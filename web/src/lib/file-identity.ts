import type { TelegramFile } from "./types";

// TDLib numeric file IDs are tied to a client session, not global identifiers.
export const fileIdentity = (file: TelegramFile) =>
  [file.telegramId, file.chatId, file.messageId, file.uniqueId].join(":");

// The stored path can differ from the Telegram name after transfer or a collision.
export function displayFileName(
  file: Pick<TelegramFile, "fileName" | "downloadStatus" | "localPath">,
) {
  return (
    (file.downloadStatus === "completed" &&
      file.localPath?.split("/").at(-1)) ||
    file.fileName
  );
}
