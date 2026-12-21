"use client";

import { displayFileName, fileIdentity } from "@/lib/file-identity";
import { useState, type ReactNode } from "react";
import prettyBytes from "pretty-bytes";
import { FileSearch, LoaderCircle } from "lucide-react";
import FilePreview from "@/components/file-image";
import FileViewer from "@/components/file-viewer";
import FileFilters from "@/components/file-filters";
import { Button } from "@/components/ui/button";
import { TransferList, FilePath } from "./transfer-list";
import { useFiles } from "@/hooks/use-files";
import { useLocale } from "@/hooks/use-locale";
import { t, translateError } from "@/lib/i18n";
import type { TelegramFile } from "@/lib/types";

function FileCoverGrid({
  files,
  onPreview,
}: {
  files: TelegramFile[];
  onPreview: (file: TelegramFile) => void;
}) {
  useLocale();
  return (
    <div className="cover-grid">
      {files.map((file) => (
        <div className="min-w-0" key={fileIdentity(file)}>
          <button
            onClick={() => onPreview(file)}
            className="group block w-full min-w-0 text-left"
            title={file.fileName}
          >
            <div className="tgflow-cover mb-3 aspect-video overflow-hidden rounded-lg bg-muted transition-shadow group-hover:shadow-md">
              <FilePreview
                file={file}
                isGalleryLayout
                className="h-full w-full object-cover"
              />
            </div>
            <p className="truncate text-base font-medium group-hover:text-primary">
              {displayFileName(file) || t("Unnamed attachment")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {prettyBytes(file.size || 0)}
            </p>
          </button>
          {file.localPath && file.downloadStatus === "completed" && (
            <FilePath path={file.localPath} />
          )}
        </div>
      ))}
    </div>
  );
}

export function FileLibrary({
  accountId = "-1",
  chatId = "-1",
  messageThreadId,
  link,
}: {
  accountId?: string;
  chatId?: string;
  messageThreadId?: number;
  link?: string;
}) {
  const model = useFiles(accountId, chatId, messageThreadId, link);
  return (
    <FileLibraryView model={model} accountId={accountId} chatId={chatId} />
  );
}

export function FileLibraryView({
  model,
  accountId = "-1",
  chatId = "-1",
  tasks = false,
  toolbar,
  onChange,
}: {
  model: ReturnType<typeof useFiles>;
  accountId?: string;
  chatId?: string;
  tasks?: boolean;
  toolbar?: ReactNode;
  onChange?: () => void;
}) {
  useLocale();
  const [preview, setPreview] = useState<TelegramFile>();
  const [open, setOpen] = useState(false);
  const showPreview = (file: TelegramFile) => {
    setPreview(file);
    setOpen(true);
  };
  return (
    <div className="flex flex-col gap-4">
      <div
        className={
          tasks
            ? "queue-tools"
            : "flex flex-wrap items-center justify-between gap-3"
        }
      >
        {toolbar ?? (
          <span className="text-sm text-muted-foreground">
            {t("Found {count} files", {
              count: model.totalCount ?? model.loadedCount,
            })}
          </span>
        )}
        <FileFilters
          telegramId={accountId}
          chatId={chatId}
          filters={model.filters}
          onFiltersChange={model.handleFilterChange}
          clearFilters={model.clearFilters}
          inlineTrigger={tasks}
        />
      </div>
      {!model.isLoading && !model.error && model.files.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-2 border-y py-9 text-center text-sm text-muted-foreground">
          <FileSearch className="size-6" aria-hidden="true" />
          <p>
            {t(
              tasks
                ? "No downloads in this view"
                : "No files match the current filters",
            )}
          </p>
          {!tasks && model.hasMore && (
            <p className="text-sm">
              {t("More Telegram messages can still be scanned.")}
            </p>
          )}
        </div>
      )}
      {model.files.length > 0 &&
        (tasks ? (
          <TransferList
            key={JSON.stringify(model.filters)}
            files={model.files}
            onChange={onChange ?? (() => void model.refresh())}
            onPreview={showPreview}
          />
        ) : (
          <FileCoverGrid files={model.files} onPreview={showPreview} />
        ))}
      {model.error && (
        <p role="alert" className="text-sm text-destructive">
          {translateError(model.error.message)}{" "}
          <Button variant="outline" onClick={() => void model.refresh()}>
            {t("Retry")}
          </Button>
        </p>
      )}
      {!model.error && (model.hasMore || model.isLoading) && (
        <Button
          variant="outline"
          className="self-center"
          disabled={model.isLoading}
          onClick={() => void model.handleLoadMore()}
        >
          {model.isLoading ? (
            <>
              <LoaderCircle className="animate-spin" />
              {t("Loading...")}
            </>
          ) : (
            t("Load more")
          )}
        </Button>
      )}
      {preview && (
        <FileViewer
          open={open}
          onOpenChange={setOpen}
          file={preview}
          onFileChange={setPreview}
          {...model}
        />
      )}
    </div>
  );
}
