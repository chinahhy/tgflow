import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest


class MigrationTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.data = self.root / "data"
        self.data.mkdir()
        self.media = self.root / "downloads"
        self.backup = self.media / ".tgflow-rollback-test"
        self.old = ["1/-777/demo.mp4", "files/1/-777/7-0123456789abcdef/demo.mp4",
                    "files/1/-778/8-1234567890abcdef/demo.mp4"]
        for index, path in enumerate(self.old):
            file = self.media / path
            file.parent.mkdir(parents=True)
            file.write_bytes(bytes([index]))
        (self.data / "chat-folders.json").write_text(json.dumps({"-777": "旅行", "-778": "摄影"}))
        self.db = sqlite3.connect(self.data / "data.db")
        self.addCleanup(self.db.close)
        self.db.execute("CREATE TABLE file_record(local_path TEXT, size INTEGER, chat_id INTEGER, download_status TEXT, type TEXT)")
        for path in self.old[:2]:
            self.db.execute("INSERT INTO file_record VALUES (?, 1, -777, 'completed', 'video')", ("/downloads/" + path,))
        self.db.commit()

    def execute(self, *args, ok=True):
        run = subprocess.run([sys.executable, Path(__file__).with_name("migrate-chat-folders.py"),
                              "--data", self.data, "--downloads", self.media, *args],
                             text=True, capture_output=True)
        self.assertEqual(run.returncode == 0, ok, run.stderr)
        return json.loads(run.stdout.splitlines()[0]) if run.stdout.startswith("{") else None

    def test_preview_migrate_and_restore(self):
        report = self.execute()
        self.assertEqual((report["files"], report["tracked"], report["renamed"]), (3, 2, 1))
        self.assertFalse(self.backup.exists())
        (self.media / "旅行").mkdir()
        (self.media / "旅行/demo.mp4").write_bytes(b"existing")
        self.execute("--apply", self.backup)
        self.assertEqual(self.execute()["files"], 0)
        self.assertEqual((self.media / "旅行/demo.mp4").read_bytes(), b"existing")
        self.assertEqual((self.media / "摄影/demo.mp4").read_bytes(), b"\x02")
        self.assertFalse((self.media / "files").exists())
        for i, (path,) in enumerate(self.db.execute("SELECT local_path FROM file_record ORDER BY rowid")):
            new = self.media / path[len("/downloads/"):]
            self.assertEqual(new.parent.name, "旅行")
            self.assertTrue(new.samefile(self.backup / self.old[i]))
        self.execute("--restore", self.backup)
        self.assertEqual(self.execute()["files"], 3)
        self.assertEqual([p.name for p in (self.media / "旅行").iterdir()], ["demo.mp4"])
        self.assertFalse((self.media / "摄影").exists())

    def test_missing_name_mismatch_and_symlink_stop_before_writes(self):
        index = self.data / "chat-folders.json"
        index.write_text("{}")
        self.assertEqual(self.execute()["missing_names"], 2)
        self.execute("--apply", self.backup, ok=False)
        index.write_text(json.dumps({"-777": "旅行", "-778": "摄影"}))
        (self.media / "旅行").symlink_to(self.data)
        self.execute("--apply", self.backup, ok=False)
        (self.media / "旅行").unlink()
        (self.media / self.old[0]).write_bytes(b"wrong size")
        self.execute("--apply", self.backup, ok=False)
        self.assertFalse(self.backup.exists())

    def test_interrupted_update_rolls_back(self):
        self.db.execute("CREATE TRIGGER fail BEFORE UPDATE ON file_record WHEN OLD.rowid=2 BEGIN SELECT RAISE(FAIL,'test'); END")
        self.db.commit()
        self.execute("--apply", self.backup, ok=False)
        self.assertEqual(self.execute()["tracked"], 2)
        self.assertFalse((self.media / "旅行").exists())
        for item in self.old:
            self.assertEqual((self.media / item).stat().st_nlink, 1)


if __name__ == "__main__":
    unittest.main()
