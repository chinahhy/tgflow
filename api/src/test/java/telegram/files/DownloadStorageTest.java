package telegram.files;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DownloadStorageTest {
    @TempDir Path temporary;

    @Test
    void storageOverviewOnlyReadsExistingBindingsAndHandlesMissingVolumes() throws Exception {
        Path downloads = temporary.resolve("downloads");
        var folders = new ChatFolders(temporary, downloads);
        assertTrue(HttpVerticle.storageInfo(downloads, folders).getBoolean("storageUnavailable"));
        assertFalse(Files.exists(downloads));
        assertFalse(Files.exists(temporary.resolve("chat-folders.json")));
        Files.createDirectory(downloads);
        folders.resolve(-1, "摄影");
        folders.resolve(-2, "摄影");
        var snapshot = HttpVerticle.storageInfo(downloads, folders);
        assertTrue(snapshot.getLong("usableBytes") >= 0);
        assertEquals("摄影 (2)", snapshot.getJsonObject("chatFolders").getString("-2"));
        assertFalse(Files.exists(downloads.resolve("摄影")));
        Path index = temporary.resolve("chat-folders.json");
        Files.writeString(index, "{broken");
        assertTrue(HttpVerticle.storageInfo(downloads, folders).getBoolean("mappingUnavailable"));
        assertEquals("{broken", Files.readString(index));
    }

    @Test
    void separatesAccountStateAndStagingAndPreservesNamesWithoutOverwriting() throws Exception {
        Path state = Files.createDirectories(temporary.resolve("ssd/account"));
        Path downloads = temporary.resolve("hdd/downloads");
        var storage = new DownloadStorage(downloads, List.of(state), temporary.resolve("ssd"));
        Path staging = storage.filesDirectory(state.toString());
        assertTrue(staging.startsWith(downloads));
        assertFalse(staging.startsWith(state));
        for (int id = 1; id <= 2; id++) {
            Path source = Files.write(staging.resolve("tdlib-" + id), new byte[]{(byte) id, 2, 3});
            var record = TdApiHelp.getFileHandler(TestMessages.file(id, "原始名称.MKV", 3, false)).orElseThrow().convertFileRecord(5);
            String published = storage.publish(record, source.toString(), "摄影群");
            assertEquals(downloads.resolve("摄影群").resolve(id == 1 ? "原始名称.MKV" : "原始名称 (2).MKV"), Path.of(published));
            assertTrue(storage.isFinalized(published));
            assertEquals(id, Files.readAllBytes(Path.of(published))[0]);
            assertFalse(Files.exists(source));
            assertEquals(published, storage.publish(record, source.toString(), "摄影群")); // Crash/restart retry.
        }
    }

    @Test
    void rejectsTruncatedAndEscapingSourcesAndSanitizesNames() throws Exception {
        Path downloads = Files.createDirectories(temporary.resolve("downloads"));
        var storage = new DownloadStorage(downloads, List.of(), temporary.resolve("ssd"));
        var record = TdApiHelp.getFileHandler(TestMessages.file(1, "../bad/name.mkv", 5, false)).orElseThrow().convertFileRecord(5);
        Path truncated = Files.write(downloads.resolve("partial"), new byte[]{1});
        assertThrows(IOException.class, () -> storage.publish(record, truncated.toString(), "摄影群"));
        assertTrue(Files.exists(truncated));
        Path outside = Files.write(temporary.resolve("outside"), new byte[5]);
        assertThrows(IOException.class, () -> storage.publish(record, outside.toString(), "摄影群"));
        assertEquals(".._bad_name.mkv", DownloadStorage.safeFileName("../bad/name.mkv", "fallback"));
        String longName = DownloadStorage.safeFileName("中".repeat(200) + ".mkv", "fallback");
        assertTrue(longName.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 240);
        assertTrue(longName.endsWith(".mkv"));
    }
    @Test
    void bindsNamesAcrossRestartsAndDisambiguatesChatsWithoutCreatingEmptyFolders() throws Exception {
        Path downloads = temporary.resolve("downloads");
        var folders = new ChatFolders(temporary, downloads);
        assertEquals("风景_旅行", folders.resolve(-100, " 风景/旅行. "));
        assertEquals("风景_旅行 (2)", folders.resolve(-101, "风景:旅行"));
        assertEquals("风景_旅行", new ChatFolders(temporary, downloads).resolve(-100, "新群名"));
        assertEquals("files (2)", folders.resolve(-102, "files"));
        assertEquals("未命名聊天", folders.resolve(-103, ".."));
        assertEquals("tdlib", folders.resolve(-104, ".tdlib"));
        assertFalse(Files.exists(downloads));
        Files.createDirectories(downloads.resolve("其他"));
        assertEquals("其他 (2)", folders.resolve(-105, "其他"));
        String longName = folders.resolve(-106, "📷".repeat(120));
        assertTrue(longName.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 240);
        assertEquals(longName, folders.resolve(-106, null));
    }

    @Test
    void safeRetryAcrossRestartAndLegacyRecognition() throws Exception {
        Path downloads = temporary.resolve("downloads");
        var storage = new DownloadStorage(downloads, List.of(), temporary);
        Path staging = storage.filesDirectory("account");
        Path source = Files.writeString(staging.resolve("data"), "abc");
        var record = TdApiHelp.getFileHandler(TestMessages.file(51, "test.mp4", 3, false)).orElseThrow().convertFileRecord(1);
        assertFalse(storage.isFinalized(source.toString()));
        Path legacy = Files.createDirectories(downloads.resolve("files/1/-100/51-a")).resolve("test.mp4");
        Files.writeString(legacy, "old");
        assertTrue(storage.isFinalized(legacy.toString()));
        String result = storage.publish(record, source.toString(), "群名");
        var restarted = new DownloadStorage(downloads, List.of(), temporary);
        assertEquals(result, restarted.publish(record, source.toString(), null));
        restarted.committed(record);
        assertThrows(IOException.class, () -> restarted.publish(record, source.toString(), null));
        assertEquals("abc", Files.readString(Path.of(result)));
        assertEquals("old", Files.readString(legacy));
        assertTrue(Files.notExists(downloads.resolve("1")));
    }

    @Test
    void rejectsReplacedGroupAndStagingSymlinks() throws Exception {
        Path downloads = temporary.resolve("downloads");
        var storage = new DownloadStorage(downloads, List.of(), temporary);
        Path source = Files.writeString(storage.filesDirectory("account").resolve("data"), "abc");
        Path outside = Files.createDirectory(temporary.resolve("outside"));
        var record = TdApiHelp.getFileHandler(TestMessages.file(52, "test.mp4", 3, false)).orElseThrow().convertFileRecord(1);
        Files.createSymbolicLink(downloads.resolve(storage.folders.resolve(record.chatId(), "群名")), outside);
        assertThrows(IOException.class, () -> storage.publish(record, source.toString(), "群名"));
        assertTrue(Files.exists(source));
        assertFalse(Files.exists(outside.resolve("test.mp4")));
        Path other = Files.createDirectory(temporary.resolve("other"));
        Files.createSymbolicLink(other.resolve(".tdlib"), outside);
        assertThrows(IOException.class, () -> new DownloadStorage(other, List.of(), temporary).filesDirectory("account"));
    }
}
