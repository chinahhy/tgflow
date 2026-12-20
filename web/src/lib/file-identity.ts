import type { TelegramFile } from "./types";

// TDLib numeric file IDs are tied to a client session, not global identifiers.
export const fileIdentity = (file: TelegramFile) =>
  [file.telegramId, file.chatId, file.messageId, file.uniqueId].join(":");
