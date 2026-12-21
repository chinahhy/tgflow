package telegram.files;

import cn.hutool.core.io.FileUtil;
import cn.hutool.core.text.StrFormatter;
import cn.hutool.core.util.StrUtil;
import cn.hutool.log.Log;
import cn.hutool.log.LogFactory;
import com.fasterxml.jackson.annotation.JsonClassDescription;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import com.openai.client.OpenAIClient;
import com.openai.client.okhttp.OpenAIOkHttpClient;
import com.openai.models.chat.completions.ChatCompletionCreateParams;
import com.openai.models.chat.completions.StructuredChatCompletionCreateParams;
import io.vertx.core.json.JsonObject;
import telegram.files.repository.FileRecord;
import telegram.files.repository.SettingAutoRecords;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Objects;
import java.util.function.Consumer;
import java.util.regex.Pattern;

public abstract class Transfer {

    private static final Log log = LogFactory.get();

    public String destination;

    public TransferPolicy transferPolicy;

    public DuplicationPolicy duplicationPolicy;

    public boolean transferHistory;

    public boolean useCaptionName;

    public JsonObject extra;

    public Consumer<TransferStatusUpdated> transferStatusUpdated;

    private FileRecord transferRecord;

    private static final int MAX_CAPTION_NAME_LENGTH = 80;

    // Keep the whole file name under common filesystem limits (~255), with margin for multibyte chars.
    private static final int MAX_FILENAME_LENGTH = 200;

    private static final Pattern ILLEGAL_FILENAME_CHARS = Pattern.compile("[\\\\/:*?\"<>|\\r\\n\\t]");

    private static final Pattern WHITESPACE = Pattern.compile("\\s+");

    public Transfer(SettingAutoRecords.TransferRule transferRule) {
        this.destination = transferRule.destination;
        this.transferPolicy = transferRule.transferPolicy;
        this.duplicationPolicy = transferRule.duplicationPolicy;
        this.transferHistory = transferRule.transferHistory;
        this.useCaptionName = transferRule.useCaptionName;
        this.extra = transferRule.extra != null ? transferRule.extra : new JsonObject();
    }

    public static Transfer create(SettingAutoRecords.TransferRule transferRule) {
        return switch (transferRule.transferPolicy) {
            case DIRECT -> new DirectTransfer(transferRule);
            case GROUP_BY_CHAT -> new GroupByChat(transferRule);
            case GROUP_BY_TYPE -> new GroupByType(transferRule);
            case GROUP_BY_AI -> new GroupByAI(transferRule);
        };
    }

    public boolean isRuleUpdated(SettingAutoRecords.TransferRule transferRule) {
        return !Objects.equals(this.destination, transferRule.destination)
               || this.transferPolicy != transferRule.transferPolicy
               || this.duplicationPolicy != transferRule.duplicationPolicy
               || this.transferHistory != transferRule.transferHistory
               || this.useCaptionName != transferRule.useCaptionName
               || !Objects.equals(this.extra, transferRule.extra);
    }

    public void transfer(FileRecord fileRecord) {
        log.debug("Start transfer file {}", fileRecord.id());
        transferRecord = fileRecord;
        transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.transferring, null));
        try {
            File originFile = new File(fileRecord.localPath());
            if (!originFile.exists()) {
                log.error("File {} not found: {}", fileRecord.id(), fileRecord.localPath());
                transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.error, null));
                return;
            }

            String transferPath = getTransferPath(fileRecord);
            // Automatic transfer may point straight back to the default chat folder.
            // In particular HASH must never delete the original by comparing it to itself.
            Path target = Path.of(transferPath);
            boolean alreadyGrouped = this instanceof GroupByChat &&
                    Files.isSameFile(originFile.toPath().toAbsolutePath().getParent(), target.toAbsolutePath().getParent());
            if (Files.exists(target) && (Files.isSameFile(originFile.toPath(), target)
                    || (alreadyGrouped && duplicationPolicy == DuplicationPolicy.SKIP))) {
                transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.completed, fileRecord.localPath()));
                return;
            }
            boolean isOverwrite = false;
            if (FileUtil.exist(transferPath)) {
                if (duplicationPolicy == DuplicationPolicy.SKIP) {
                    log.trace("Skip file {}", fileRecord.id());
                    transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.idle, null));
                    return;
                }

                if (duplicationPolicy == DuplicationPolicy.OVERWRITE) {
                    log.trace("Overwrite file {}", fileRecord.id());
                    isOverwrite = true;
                }

                if (duplicationPolicy == DuplicationPolicy.RENAME) {
                    transferPath = getUniquePath(transferPath);
                    log.trace("Rename file {} to {}", fileRecord.id(), transferPath);
                }

                if (duplicationPolicy == DuplicationPolicy.HASH) {
                    if (MessyUtils.compareFilesMD5(FileUtil.file(fileRecord.localPath()), FileUtil.file(transferPath))) {
                        log.trace("File {} is the same as {}", fileRecord.id(), transferPath);
                        FileUtil.del(fileRecord.localPath());
                        transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.completed, transferPath));
                        return;
                    } else {
                        transferPath = getUniquePath(transferPath);
                        log.trace("Rename file {} to {}", fileRecord.id(), transferPath);
                    }
                }
            }

            FileUtil.move(Path.of(fileRecord.localPath()), Path.of(transferPath), isOverwrite);
            log.info("Transfer file {} to {}, duplication policy: {} overwrite: {}", fileRecord.id(), transferPath, duplicationPolicy, isOverwrite);

            transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.completed, transferPath));
        } catch (Exception e) {
            log.error(e, "Transfer file {} error", fileRecord.id());
            transferStatusUpdated.accept(new TransferStatusUpdated(fileRecord, FileRecord.TransferStatus.error, null));
        } finally {
            transferRecord = null;
        }
    }

    private String getUniquePath(String path) {
        if (!FileUtil.exist(path)) {
            return path;
        }
        String name = FileUtil.getName(path);
        String parent = FileUtil.getParent(path, 1);
        String extension = FileUtil.extName(name);
        String baseName = FileUtil.mainName(name);
        int i = 1;
        while (FileUtil.exists(Path.of(parent, "%s-%d.%s".formatted(baseName, i, extension)), false)) {
            i++;
        }
        return Path.of(parent, "%s-%d.%s".formatted(baseName, i, extension)).toString();
    }

    /**
     * Builds the destination file name. When {@link #useCaptionName} is enabled and the file has a
     * caption, replace a numeric placeholder or append the caption to a meaningful name,
     * capped at {@link #MAX_FILENAME_LENGTH}. Falls back to the original file name when disabled or
     * when there is no usable caption.
     * <p>Note: the GROUP_BY_AI policy may instead use a file name chosen by the model (when it returns
     * a path that already includes a file name); in that case the caption is not appended.
     */
    protected String buildFileName(FileRecord fileRecord) {
        String originalName = DownloadStorage.safeFileName(fileRecord.fileName(), FileUtil.getName(fileRecord.localPath()));
        if (!useCaptionName || StrUtil.isBlank(fileRecord.caption())) {
            return originalName;
        }
        String caption = sanitizeForFileName(fileRecord.caption());
        if (StrUtil.isBlank(caption) || caption.matches("[. ]+")) {
            return originalName;
        }
        String extension = FileUtil.extName(originalName);
        String baseName = FileUtil.mainName(originalName);
        // Only drop a purely numeric Telegram stem. A real title such as "2024_trip" is meaningful.
        String stem = baseName.matches("[0-9]+")
                ? caption.replaceFirst("^[. ]+", "")
                : "%s_%s".formatted(baseName, caption);
        String suffix = StrUtil.isBlank(extension) ? "" : "." + extension;
        // Cap the whole file name (preserving the extension) so a long original name plus the
        // caption can't exceed common filesystem limits.
        int maxStem = MAX_FILENAME_LENGTH - suffix.length();
        if (maxStem > 0 && stem.length() > maxStem) {
            stem = truncate(stem, maxStem);
        }
        return DownloadStorage.safeFileName(stem + suffix, originalName);
    }

    private static String truncate(String text, int limit) {
        int end = Character.isHighSurrogate(text.charAt(limit - 1)) ? limit - 1 : limit;
        return text.substring(0, end).stripTrailing();
    }

    private static String sanitizeForFileName(String text) {
        if (text == null) {
            return "";
        }
        // Replace characters that are illegal/problematic in file names and collapse whitespace.
        String sanitized = WHITESPACE.matcher(ILLEGAL_FILENAME_CHARS.matcher(text).replaceAll(" "))
                .replaceAll(" ")
                .trim();
        if (sanitized.length() > MAX_CAPTION_NAME_LENGTH) {
            sanitized = truncate(sanitized, MAX_CAPTION_NAME_LENGTH);
        }
        return sanitized;
    }

    public FileRecord getTransferRecord() {
        return transferRecord;
    }

    protected abstract String getTransferPath(FileRecord fileRecord) throws IOException;

    static class GroupByChat extends Transfer {

        public GroupByChat(SettingAutoRecords.TransferRule transferRule) {
            super(transferRule);
        }

        @Override
        protected String getTransferPath(FileRecord fileRecord) throws IOException {
            String title = TelegramVerticles.get(fileRecord.telegramId())
                    .map(t -> t.getChat(fileRecord.chatId())).map(chat -> chat.title).orElse(null);
            String name = DownloadStorage.configured().folders.resolve(fileRecord.chatId(), title);
            Path directory = ChatFolders.directory(Path.of(destination), name);
            Path source = Path.of(fileRecord.localPath());
            String targetName = buildFileName(fileRecord);
            if (Files.isSameFile(directory, source.toAbsolutePath().getParent())) {
                String original = DownloadStorage.safeFileName(fileRecord.fileName(), source.getFileName().toString());
                if (targetName.equals(original)) {
                    return fileRecord.localPath(); // Preserve suffixes already assigned during publication.
                }
            }
            return directory.resolve(targetName).toString();
        }
    }

    static class GroupByType extends Transfer {

        public GroupByType(SettingAutoRecords.TransferRule transferRule) {
            super(transferRule);
        }

        @Override
        protected String getTransferPath(FileRecord fileRecord) {
            String name = buildFileName(fileRecord);
            return Path.of(destination,
                    fileRecord.type(),
                    name
            ).toString();
        }
    }

    static class GroupByAI extends Transfer {
        private final OpenAIClient client;

        private final String promptTemplate;

        public GroupByAI(SettingAutoRecords.TransferRule transferRule) {
            super(transferRule);
            promptTemplate = extra.getString("promptTemplate");
            if (StrUtil.isBlank(promptTemplate)) {
                throw new IllegalArgumentException("Prompt template is required for AI classification transfer policy");
            }
            client = OpenAIOkHttpClient.fromEnv();
        }

        @Override
        protected String getTransferPath(FileRecord fileRecord) {
            Map<String, Object> fileMap = FileRecord.toMap(fileRecord);
            String prompt = StrFormatter.format(promptTemplate, fileMap, false);
            StructuredChatCompletionCreateParams<AIClassificationResult> createParams = ChatCompletionCreateParams.builder()
                    .model(Config.OPENAI_MODEL)
                    .responseFormat(AIClassificationResult.class)
                    .addUserMessage(prompt)
                    .build();

            AIClassificationResult result = client.chat().completions().create(createParams).choices().stream()
                    .flatMap(choice -> choice.message().content().stream())
                    .findFirst()
                    .orElseThrow(() -> new IllegalStateException("No classification result from AI"));
            if (StrUtil.isBlank(result.path)) {
                throw new IllegalStateException("Invalid classification result from AI: " + result);
            }
            log.debug("File {} classified to {} by AI, reason: {}", fileRecord.id(), result.path, result.reason);
            String name = buildFileName(fileRecord);
            // If the model returned a path that already includes a file name (has an extension),
            // that AI-chosen name is used as-is — the caption is intentionally not appended here.
            if (StrUtil.isNotBlank(FileUtil.extName(result.path))) {
                name = "";
            }

            return Path.of(destination,
                    result.path,
                    name
            ).toString();
        }

    }

    static class DirectTransfer extends Transfer {

        public DirectTransfer(SettingAutoRecords.TransferRule transferRule) {
            super(transferRule);
        }

        @Override
        protected String getTransferPath(FileRecord fileRecord) {
            String name = buildFileName(fileRecord);
            return Path.of(destination, name).toString();
        }
    }

    public record TransferStatusUpdated(FileRecord fileRecord,
                                        FileRecord.TransferStatus transferStatus,
                                        String localPath) {
    }

    public enum TransferPolicy {
        /**
         * Transfer files to the specified destination without grouping
         */
        DIRECT,
        /**
         * Transfer files by chat name
         */
        GROUP_BY_CHAT,
        /**
         * Transfer files by type
         */
        GROUP_BY_TYPE,
        /**
         * Transfer files by AI classification
         */
        GROUP_BY_AI,
    }

    public enum DuplicationPolicy {
        /**
         * Overwrite the existing file
         */
        OVERWRITE,
        /**
         * Rename the file with a suffix
         */
        RENAME,
        /**
         * Skip the file
         */
        SKIP,
        /**
         * Calculate the hash of the file and compare with the existing file, if the hash is the same,
         * delete the original file and set the local path to the existing file, otherwise, move the file
         */
        HASH,
    }

    @JsonClassDescription("AI Classification Result")
    static class AIClassificationResult {
        @JsonProperty
        @JsonPropertyDescription("A relative path for classification, e.g., images/nature, documents/work/example.pdf")
        public String path;

        @JsonProperty
        @JsonPropertyDescription("Reason for classification or can't classify")
        public String reason;
    }
}
