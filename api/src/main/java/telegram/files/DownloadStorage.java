package telegram.files;

import io.vertx.core.json.JsonObject;
import telegram.files.repository.FileRecord;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.nio.file.attribute.BasicFileAttributes;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;

/** TDLib staging and final media live on the download volume; account databases do not. */
public final class DownloadStorage {
    private final Path root;
    private final List<Path> sourceRoots;

    final ChatFolders folders;
    private final Path pending;

    DownloadStorage(Path root, List<Path> legacyRoots, Path state) {
        folders = new ChatFolders(state, root);
        pending = state.resolve("publishing");
        this.root = root.toAbsolutePath().normalize();
        var roots = new java.util.ArrayList<Path>();
        roots.add(this.root);
        legacyRoots.forEach(path -> roots.add(path.toAbsolutePath().normalize()));
        this.sourceRoots = List.copyOf(roots);
    }

    public static DownloadStorage configured() {
        return Configured.INSTANCE;
    }

    private static final class Configured {
        private static final DownloadStorage INSTANCE = new DownloadStorage(Path.of(Config.DOWNLOAD_ROOT),
                List.of(Path.of(Config.TELEGRAM_ROOT)), Path.of(Config.APP_ROOT));
    }

    public Path filesDirectory(String accountRoot) throws IOException {
        Path staging = ChatFolders.directory(root, ".tdlib");
        return ChatFolders.directory(staging, digest(Path.of(accountRoot).getFileName().toString()));
    }

    public boolean isFinalized(String path) {
        if (path == null || path.isBlank()) return false;
        try {
            Path file = Path.of(path).toAbsolutePath().normalize();
            if (!file.startsWith(root) || !Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) return false;
            Path relative = root.relativize(file);
            if (relative.getName(0).toString().startsWith(".")) return false;
            if (relative.getNameCount() != 2 && !relative.startsWith("files")) return false;
            return file.toRealPath().equals(root.toRealPath().resolve(relative));
        } catch (IOException | InvalidPathException ignored) {
            return false;
        }
    }

    private Path receipt(FileRecord record) {
        return pending.resolve(digest(record.telegramId() + ":" + record.uniqueId()) + ".json");
    }

    private static String fileKey(Path path) throws IOException {
        Object key = Files.readAttributes(path, BasicFileAttributes.class, LinkOption.NOFOLLOW_LINKS).fileKey();
        return key == null ? null : key.toString();
    }

    synchronized void committed(FileRecord record) throws IOException {
        if (!"thumbnail".equals(record.type())) Files.deleteIfExists(receipt(record));
    }

    public synchronized String publish(FileRecord record, String sourcePath, String chatTitle) throws IOException {
        if ("thumbnail".equals(record.type())) return sourcePath;
        if (isFinalized(record.localPath())) return record.localPath();
        if (sourcePath == null || sourcePath.isBlank()) throw new IOException("Downloaded file path is missing");
        Path source = Path.of(sourcePath).toAbsolutePath().normalize();
        Path receipt = receipt(record);
        // A restart can happen between the move and the DB commit. A matching filename and
        // size alone never imply ownership. Verify the original filesystem identity as well.
        if (Files.isRegularFile(receipt)) {
            JsonObject previous = new JsonObject(Files.readString(receipt));
            String path = previous.getString("path");
            if (isFinalized(path) && previous.getString("key") != null
                    && previous.getString("key").equals(fileKey(Path.of(path)))
                    && (record.size() <= 0 || Files.size(Path.of(path)) == record.size())) return path;
        }
        if (!Files.isRegularFile(source, LinkOption.NOFOLLOW_LINKS)) throw new IOException("Downloaded file is missing");
        boolean allowed = false;
        for (Path allowedRoot : sourceRoots) {
            if (Files.isDirectory(allowedRoot) && source.toRealPath().startsWith(allowedRoot.toRealPath())) allowed = true;
        }
        if (!allowed) throw new IOException("Downloaded file is outside the configured storage roots");
        if (record.size() > 0 && Files.size(source) != record.size()) throw new IOException("Downloaded file size does not match the attachment");
        Path directory = ChatFolders.directory(root, folders.resolve(record.chatId(), chatTitle));
        String name = safeFileName(record.fileName(), source.getFileName().toString());
        String key = fileKey(source);
        for (int n = 1; ; n++) {
            Path target = directory.resolve(n == 1 ? name : numbered(name, n));
            if (Files.exists(target, LinkOption.NOFOLLOW_LINKS)) continue;
            ChatFolders.save(receipt, new JsonObject().put("path", target.toString()).put("key", key));
            try {
                Files.move(source, target);
                return target.toString();
            } catch (FileAlreadyExistsException collision) {
                // Retry with another name, never replace an existing attachment.
            }
        }
    }

    public static String safeFileName(String original, String fallback) {
        String name = original == null || original.isBlank() ? fallback : original;
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceAll("[. ]+$", "").strip();
        if (name.isBlank() || name.equals(".") || name.equals("..")) name = "attachment";
        return numbered(name, 1);
    }

    static String numbered(String name, int number) {
        int dot = name.lastIndexOf('.');
        String suffix = dot > 0 && name.length() - dot < 20 ? name.substring(dot) : "";
        String stem = suffix.isEmpty() ? name : name.substring(0, dot);
        return shorten(stem, (number == 1 ? "" : " (" + number + ")") + suffix);
    }

    static String shorten(String stem, String suffix) {
        while ((stem + suffix).getBytes(StandardCharsets.UTF_8).length > 240) {
            stem = stem.substring(0, stem.offsetByCodePoints(stem.length(), -1));
        }
        return stem + suffix;
    }

    private static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8))).substring(0, 16);
        } catch (java.security.NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
