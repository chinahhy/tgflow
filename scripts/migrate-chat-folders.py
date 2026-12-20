#!/usr/bin/env python3
"""Offline migration of TGFlow's two legacy SQLite layouts. Defaults to a read-only inventory."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import sqlite3
import stat
import unicodedata


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def component(name):
    return isinstance(name, str) and name not in ("", ".", "..") and "/" not in name and "\\" not in name


def identity(path):
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode), "Unexpected non-regular file")
    return [info.st_dev, info.st_ino, info.st_size]


def folded(name):
    return unicodedata.normalize("NFC", name).casefold()


def available(name, used):
    stem, ext = os.path.splitext(name)
    candidate = name
    n = 1
    while folded(candidate) in used:
        n += 1
        suffix = f" ({n}){ext}"
        require(len(os.fsencode(suffix)) < 255, "File extension too long")
        while len(os.fsencode(stem + suffix)) > 255:
            stem = stem[:-1]
        candidate = stem + suffix
    used.add(folded(candidate))
    return candidate


def legacy_chat(path):
    parts = PurePosixPath(path).parts
    if len(parts) == 5 and parts[0] == "files" and parts[1].isdigit() and re.fullmatch(r"-?\d+-[0-9a-f]{16}", parts[3]):
        chat = parts[2]
    elif len(parts) == 3 and parts[0].isdigit():
        chat = parts[1]
    else:
        return None
    return chat if re.fullmatch(r"-?\d+", chat) else None


def plan(db, root, names, prefix):
    registered = {}
    for path, size, chat in db.execute("""SELECT local_path, size, chat_id FROM file_record
            WHERE download_status='completed' AND type!='thumbnail' AND local_path IS NOT NULL"""):
        if path.startswith(prefix) and legacy_chat(path[len(prefix):]) is not None:
            key = path[len(prefix):]
            require(legacy_chat(key) == str(chat) and key not in registered, "Ambiguous legacy database entry")
            registered[key] = size
    require(len(set(map(folded, names.values()))) == len(names), "Conflicting chat mappings")
    for name in names.values():
        require(component(name) and not name.startswith(".") and folded(name) != "files", "Unsafe chat mapping")
    roots = sorted(p for p in root.iterdir() if (p.name == "files" or p.name.isdigit()) and p.name not in names.values())
    items, used, unresolved = [], {}, set()
    for base in roots:
        require(base.is_dir() and not base.is_symlink(), "Unsafe legacy tree")
        for path in sorted(base.rglob("*")):
            require(not path.is_symlink(), "Symlink in legacy tree")
            if path.is_dir() or path.name == ".DS_Store":
                continue
            old = str(path.relative_to(root))
            chat = legacy_chat(old)
            require(chat is not None, "Unknown layout inside legacy tree")
            if chat not in names:
                unresolved.add(chat)
            folder = names.get(chat, "preview-" + chat)
            dest = root / folder
            if folder not in used:
                require(not dest.is_symlink() and (not dest.exists() or dest.is_dir()), "Unsafe chat directory")
                used[folder] = {folded(p.name) for p in dest.iterdir()} if dest.exists() else set()
            new = str(Path(folder) / available(path.name, used[folder]))
            info = identity(path)
            tracked = old in registered
            if tracked:
                require(registered.pop(old) in (0, info[2]), "Recorded size mismatch")
            items.append(dict(old=old, new=new, tracked=tracked, identity=info))
    require(not registered, "Missing files for legacy database entries")
    return dict(roots=[p.name for p in roots], items=items, unresolved=len(unresolved), prefix=prefix)


def update(db, item, prefix, reverse=False):
    if item["tracked"]:
        before, after = (item["new"], item["old"]) if reverse else (item["old"], item["new"])
        result = db.execute("UPDATE file_record SET local_path=? WHERE local_path=? AND type!='thumbnail' AND download_status='completed'",
                            (prefix + after, prefix + before))
        require(result.rowcount == 1, "Database row changed during migration")


def restore(db, root, backup, manifest):
    """Restore both a completed migration and an interrupted hard-link pass, without overwrites."""
    require(not backup.is_symlink() and backup.is_dir(), "Invalid backup")
    for name in manifest["roots"]:
        require(name == "files" or name.isdigit(), "Invalid legacy directory")
        old, saved = root / name, backup / name
        require(not old.is_symlink() and not saved.is_symlink() and old.is_dir() != saved.is_dir(),
                "Cannot restore a conflicting legacy tree")
    for item in manifest["items"]:
        old, new = Path(item["old"]), Path(item["new"])
        require(not old.is_absolute() and legacy_chat(old) and old.parts[0] in manifest["roots"]
                and ".." not in old.parts and not new.is_absolute() and len(new.parts) == 2
                and all(component(part) for part in new.parts) and new.parts[0] not in manifest["roots"]
                and not new.parts[0].startswith("."), "Unsafe rollback path")
        parent = backup if (backup / old.parts[0]).is_dir() else root
        require((parent / old).resolve() == parent / old and identity(parent / old) == item["identity"], "Original changed")
        dest = root / new
        require(not dest.parent.is_symlink() and not dest.is_symlink(), "Unsafe rollback destination")
        if dest.exists():
            require(identity(dest) == item["identity"], "Destination was replaced")
        if item["tracked"]:
            prefix = manifest["prefix"]
            count = db.execute("SELECT count(*) FROM file_record WHERE local_path=?", (prefix + str(old),)).fetchone()[0]
            if not count:
                update(db, item, prefix, True)
    for name in manifest["roots"]:
        if (backup / name).exists():
            (backup / name).rename(root / name)
    for item in manifest["items"]:
        dest = root / item["new"]
        if dest.exists():
            require(identity(dest) == identity(root / item["old"]), "Refusing to unlink a different file")
            dest.unlink()
    for name in manifest.get("created", []):
        if component(name) and (root / name).is_dir() and not any((root / name).iterdir()):
            (root / name).rmdir()
    db.commit()


def migrate(db, root, backup, manifest):
    require(not manifest["unresolved"], "Missing chat mappings. Start the updated app to populate chat-folders.json first.")
    require(not backup.exists() and not backup.is_symlink(), "Choose an unused backup directory")
    require(backup.parent.stat().st_dev == root.stat().st_dev, "Rollback folder must be on the same filesystem")
    created = {Path(row["new"]).parts[0] for row in manifest["items"]}
    manifest["created"] = sorted(n for n in created if not (root / n).exists())
    backup.mkdir(mode=0o700)
    with (backup / "manifest.json").open("x", encoding="utf-8") as out:
        json.dump(manifest, out, ensure_ascii=False)
        out.flush()
        os.fsync(out.fileno())
    linked = []
    try:
        for name in manifest["created"]:
            (root / name).mkdir()
        for item in manifest["items"]:
            old, new = root / item["old"], root / item["new"]
            require(not new.parent.is_symlink() and identity(old) == item["identity"], "Source changed")
            os.link(old, new, follow_symlinks=False)
            linked.append(new)
            require(identity(new) == item["identity"], "Hard link verification failed")
            update(db, item, manifest["prefix"])
        for name in manifest["roots"]:
            (root / name).rename(backup / name)
        require(db.execute("PRAGMA quick_check").fetchone() == ("ok",), "SQLite check failed")
        db.commit()
    except BaseException:
        db.rollback()
        for name in manifest["roots"]:
            if (backup / name).exists() and not (root / name).exists():
                (backup / name).rename(root / name)
        for path, item in zip(linked, manifest["items"]):
            if identity(path) == identity(root / item["old"]):
                path.unlink()
        for name in manifest["created"]:
            if (root / name).is_dir() and not any((root / name).iterdir()):
                (root / name).rmdir()
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--downloads", type=Path, required=True)
    parser.add_argument("--container-root", default="/downloads")
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--apply", type=Path, metavar="NEW_BACKUP_DIR")
    action.add_argument("--restore", type=Path, metavar="BACKUP_DIR")
    args = parser.parse_args()
    root = args.downloads.resolve(strict=True)
    data = args.data.resolve(strict=True)
    backup = args.apply or args.restore
    mode = "rw" if backup else "ro"
    with sqlite3.connect((data / "data.db").as_uri() + "?mode=" + mode, uri=True, timeout=5) as db:
        if backup:
            require(not backup.is_symlink(), "Refusing a symlink backup")
            backup = backup.resolve()
            require(backup != root and (root not in backup.parents or
                    (backup.parent == root and backup.name.startswith(".tgflow-rollback-"))), "Invalid backup location")
            db.execute("BEGIN IMMEDIATE")
        if args.restore:
            restore(db, root, backup, json.loads((backup / "manifest.json").read_text()))
            print("Restored legacy paths")
            return
        index = data / "chat-folders.json"
        names = json.loads(index.read_text()) if index.exists() else {}
        result = plan(db, root, names, args.container_root.rstrip("/") + "/")
        items = result["items"]
        print(json.dumps(dict(files=len(items), tracked=sum(row["tracked"] for row in items),
                              bytes=sum(row["identity"][2] for row in items), missing_names=result["unresolved"],
                              renamed=sum(Path(i["old"]).name != Path(i["new"]).name for i in items))))
        if args.apply and items:
            migrate(db, root, backup, result)
            print("Migration committed and verified")


if __name__ == "__main__":
    main()
