"use client";

import { useState, type ReactNode } from "react";
import prettyBytes from "pretty-bytes";
import { FileSearch, LoaderCircle } from "lucide-react";
import FilePreview from "@/components/file-image";
import FileViewer from "@/components/file-viewer";
import FileFilters from "@/components/file-filters";
import { Button } from "@/components/ui/button";
import { TaskActions } from "@/components/task-actions";
import { useFiles } from "@/hooks/use-files";
import { useLocale } from "@/hooks/use-locale";
import { t, translateError, formatDate } from "@/lib/i18n";
import type { TelegramFile } from "@/lib/types";

function TaskStatus({
  file,
  showFailureTime,
}: {
  file: TelegramFile;
  showFailureTime: boolean;
}) {
  useLocale();
  const percentage =
    file.size > 0
      ? Math.max(
          0,
          Math.min(100, Math.floor((file.downloadedSize / file.size) * 100)),
        )
      : 0;
  const names = {
    idle: "Not Download",
    downloading: "Downloading",
    paused: "Paused",
    completed: "Completed",
    error: "Download failed",
  };
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      <span className={file.downloadStatus === "error" ? "sr-only" : undefined}>
        {t(names[file.downloadStatus])}
      </span>
      {file.downloadStatus === "downloading" && (
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={t("Download progress")}
            aria-valuenow={percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${percentage}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">{percentage}%</span>
        </div>
      )}
      {file.downloadStatus === "error" && (
        <div className="flex flex-col gap-1">
          <span className="break-words">
            {file.errorMessage
              ? translateError(file.errorMessage)
              : t("No failure reason was recorded")}
          </span>
          {showFailureTime && file.errorAt ? (
            <time
              className="text-xs text-muted-foreground"
              dateTime={new Date(file.errorAt).toISOString()}
            >
              {formatDate(file.errorAt, {
                dateStyle: "short",
                timeStyle: "short",
              })}
            </time>
          ) : null}
        </div>
      )}
    </div>
  );
}

function TaskList({
  files,
  onChange,
  onPreview,
  showFailureTime,
}: {
  files: TelegramFile[];
  onChange?: () => void;
  onPreview: (file: TelegramFile) => void;
  showFailureTime: boolean;
}) {
  useLocale();
  return (
    <ul className="divide-y border-y border-border">
      {files.map((file) => (
        <li
          key={file.uniqueId}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 sm:py-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.12fr)_80px] lg:gap-x-7 lg:py-[22px]"
        >
          <button
            type="button"
            className="flex min-w-0 items-center gap-3 rounded-lg text-left hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:gap-5"
            onClick={() => onPreview(file)}
            title={file.fileName}
          >
            <div
              aria-hidden="true"
              className="tgflow-cover h-12 w-[68px] shrink-0 overflow-hidden rounded-[9px] bg-muted md:h-[58px] md:w-[86px] xl:h-[68px] xl:w-[100px]"
            >
              <FilePreview file={file} className="h-full w-full object-cover" />
            </div>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-sm font-semibold sm:text-base">
                {file.fileName || t("Unnamed attachment")}
              </span>
              <span className="text-xs tabular-nums text-muted-foreground sm:text-sm">
                {prettyBytes(file.size || 0)}
              </span>
            </span>
          </button>
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <TaskStatus file={file} showFailureTime={showFailureTime} />
          </div>
          <div className="col-start-2 row-start-1 flex justify-end lg:col-auto lg:row-auto">
            <TaskActions file={file} onChange={onChange} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function FileCoverGrid({
  files,
  onPreview,
}: {
  files: TelegramFile[];
  onPreview: (file: TelegramFile) => void;
}) {
  useLocale();
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">
      {files.map((file) => (
        <button
          key={file.uniqueId}
          onClick={() => onPreview(file)}
          className="group min-w-0 text-left"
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
            {file.fileName || t("Unnamed attachment")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {prettyBytes(file.size || 0)}
          </p>
        </button>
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
}: {
  model: ReturnType<typeof useFiles>;
  accountId?: string;
  chatId?: string;
  tasks?: boolean;
  toolbar?: ReactNode;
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
      <div className="flex flex-wrap items-center justify-between gap-3">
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
          {!tasks && <FileSearch className="size-6" aria-hidden="true" />}
          <p>
            {t(
              tasks
                ? "No downloads in this view"
                : "No files match the current filters",
            )}
          </p>
          {model.hasMore && (
            <p className="text-sm">
              {t("More Telegram messages can still be scanned.")}
            </p>
          )}
        </div>
      )}
      {model.files.length > 0 &&
        (tasks ? (
          <TaskList
            files={model.files}
            onChange={() => void model.refresh()}
            onPreview={showPreview}
            showFailureTime={model.filters.downloadStatus === "error"}
          />
        ) : (
          <FileCoverGrid files={model.files} onPreview={showPreview} />
        ))}
      {model.error && (
        <p role="alert" className="text-sm text-destructive">
          {translateError(model.error.message)}
        </p>
      )}
      {(model.hasMore || model.isLoading) && (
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
