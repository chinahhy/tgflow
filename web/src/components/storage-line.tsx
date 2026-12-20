"use client";
import useSWR from "swr";
import Link from "next/link";
import prettyBytes from "pretty-bytes";
import { FolderOpen, TriangleAlert } from "lucide-react";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

export type StorageInfo = {
  appRoot: string;
  downloadRoot: string;
  filesRoot: string;
  usableBytes?: number;
  writable?: boolean;
  storageUnavailable?: boolean;
  mappingUnavailable?: boolean;
  chatFolders?: Record<string, string>;
};
export function directory(data?: StorageInfo, chat?: string | number) {
  const folder = chat !== undefined ? data?.chatFolders?.[chat] : undefined;
  return data?.filesRoot
    ? data.filesRoot.replace(/\/$/, "") + "/" + (folder || t("Chat folder"))
    : undefined;
}
export function StorageLine({ chat }: { chat?: string | number }) {
  useLocale();
  const { data, error } = useSWR<StorageInfo, Error>("/storage");
  const warning =
    error ||
    data?.storageUnavailable ||
    data?.writable === false ||
    data?.usableBytes === 0 ||
    data?.mappingUnavailable;
  const Icon = warning ? TriangleAlert : FolderOpen;
  return (
    <Link
      href="/settings?tab=storage"
      className={
        "storage-line " +
        (warning ? "text-destructive" : "text-muted-foreground")
      }
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate" title={directory(data, chat)}>
        {directory(data, chat) ??
          (error ? t("Storage unavailable") : t("Loading..."))}
      </span>
      {warning ? (
        <span>
          {data?.mappingUnavailable
            ? t("Check folder mapping")
            : t("Check disk space and permissions")}
        </span>
      ) : (
        typeof data?.usableBytes === "number" && (
          <span className="shrink-0">
            · {t("{value} available", { value: prettyBytes(data.usableBytes) })}
          </span>
        )
      )}
    </Link>
  );
}
