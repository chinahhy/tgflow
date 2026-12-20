package telegram.files;

import io.vertx.core.json.JsonObject;

import java.io.IOException;
import java.nio.file.*;
import java.text.Normalizer;

/** A stable folder per Telegram chat. Only chats used for downloads or automation are registered. */
final class ChatFolders {
    private final Path index;
    private final Path downloads;

    ChatFolders(Path state, Path downloads) {
        this.index = state.resolve("chat-folders.json");
        this.downloads = downloads;
    }

    // Read only the persisted mapping. Rendering the UI must never reserve a name.
    JsonObject snapshot() throws IOException {
        if (!Files.isRegularFile(index, LinkOption.NOFOLLOW_LINKS)) return new JsonObject();
        var names = new JsonObject(Files.readString(index));
        names.getMap().entrySet().removeIf(entry -> !entry.getKey().matches("-?[0-9]+")
                || !(entry.getValue() instanceof String name)
                || name.isEmpty() || !name.equals(sanitize(name)) || name.equalsIgnoreCase("files"));
        return names;
    }

    synchronized String resolve(long chatId, String title) throws IOException {
        JsonObject names = Files.exists(index) ? new JsonObject(Files.readString(index)) : new JsonObject();
        String key = Long.toString(chatId);
        String known = names.getString(key);
        if (known != null) {
            if (known.isEmpty() || !known.equals(sanitize(known)) || known.equalsIgnoreCase("files")) {
                throw new IOException("Invalid saved chat folder");
            }
            return known;
        }
        String base = sanitize(title);
        if (base.isEmpty()) base = "未命名聊天";
        String name = base;
        for (int n = 2; reserved(names, name) || Files.exists(downloads.resolve(name), LinkOption.NOFOLLOW_LINKS); n++) {
            name = DownloadStorage.shorten(base, " (" + n + ")");
        }
        save(index, names.put(key, name));
        return name;
    }

    private static boolean reserved(JsonObject names, String name) {
        return "files".equalsIgnoreCase(name) || names.getMap().values().stream().anyMatch(value -> name.equalsIgnoreCase((String) value));
    }

    private static String sanitize(String title) {
        if (title == null) return "";
        String clean = Normalizer.normalize(title, Normalizer.Form.NFC)
                .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").strip()
                .replaceAll("^[. ]+|[. ]+$", "");
        return DownloadStorage.shorten(clean, "").replaceAll("[. ]+$", "").strip();
    }

    static void save(Path file, JsonObject data) throws IOException {
        Files.createDirectories(file.getParent());
        Path temp = Files.createTempFile(file.getParent(), ".download-", ".tmp");
        try {
            Files.writeString(temp, data.encode());
            Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    /** Only accept a single directory component. Never follow a link in place of a group. */
    static Path directory(Path parent, String name) throws IOException {
        if (name.isBlank() || name.equals(".") || name.equals("..") || name.contains("/") || name.contains("\\")) {
            throw new IOException("Invalid folder name");
        }
        Files.createDirectories(parent);
        Path child = parent.resolve(name);
        try {
            Files.createDirectory(child);
        } catch (FileAlreadyExistsException e) {
            if (!Files.isDirectory(child, LinkOption.NOFOLLOW_LINKS)) throw new IOException("Unsafe download folder", e);
        }
        if (!child.toRealPath().getParent().equals(parent.toRealPath())) throw new IOException("Folder outside download root");
        return child;
    }
}
