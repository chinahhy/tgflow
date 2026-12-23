"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import useSWR from "swr";
import prettyBytes from "pretty-bytes";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  TriangleAlert,
} from "lucide-react";
import { t, translateError, formatDate } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import { useSettings } from "@/hooks/use-settings";
import { useTransferMeter } from "@/hooks/use-transfer-meter";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import type { TelegramFile } from "@/lib/types";
import FilePreview from "./file-image";
import { TaskActions } from "./task-actions";
import { directory, type StorageInfo } from "./storage-line";

import { displayFileName, fileIdentity as identity } from "@/lib/file-identity";
function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  return [hours || null, Math.floor(seconds / 60) % 60, seconds % 60]
    .filter((v) => v !== null)
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

export function FilePath({ path }: { path: string }) {
  const [, copy] = useCopyToClipboard();
  return (
    <button
      type="button"
      className="file-path"
      title={path}
      aria-label={t("Copy path") + " " + path}
      onClick={() => copy(path)}
    >
      <span dir="auto">{path}</span>
      <Copy className="size-3.5 shrink-0" />
    </button>
  );
}

function Progress({
  file,
  bytes,
  speed,
  bits,
  expanded,
  onToggle,
}: {
  file: TelegramFile;
  bytes: number;
  speed: number;
  bits: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const paused = file.downloadStatus === "paused";
  const percent =
    file.size > 0
      ? Math.min(100, Math.max(0, Math.floor((bytes * 100) / file.size)))
      : undefined;
  if (file.downloadStatus === "error")
    return (
      <button
        type="button"
        className="task-failure"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <TriangleAlert className="size-4 shrink-0" />
        <span className="truncate">
          {file.errorMessage
            ? translateError(file.errorMessage)
            : t("No failure reason was recorded")}
        </span>
        <span className="shrink-0 text-xs underline underline-offset-4">
          {expanded ? t("Hide details") : t("Show details")}
        </span>
      </button>
    );
  if (file.downloadStatus === "completed")
    return (
      <div className="flex items-center gap-2 text-sm text-[hsl(var(--success))]">
        <CheckCircle2 className="size-4" />
        {t("Completed")}
      </div>
    );
  if (file.downloadStatus === "idle") return <span>{t("Not Download")}</span>;
  return (
    <div className="task-meter" data-paused={paused}>
      <div className="flex items-center justify-between gap-2">
        <span>{paused ? t("Paused") : t("Downloading")}</span>
        {speed > 0 && !paused && (
          <span className="truncate tabular-nums text-muted-foreground">
            {prettyBytes(bits ? speed * 8 : speed, {
              bits,
              maximumFractionDigits: 1,
            })}
            /s{" "}
            {file.size > bytes &&
              " · " +
                t("{time} left", {
                  time: duration(Math.ceil((file.size - bytes) / speed)),
                })}
          </span>
        )}
        <span className="tabular-nums">
          {percent === undefined
            ? prettyBytes(bytes)
            : percent + "%"}
        </span>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label={t("Download progress")}
        aria-valuenow={percent}
        aria-valuetext={
          percent === undefined ? t("{size} downloaded", { size: prettyBytes(bytes) }) : undefined
        }
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ transform: "scaleX(" + (percent ?? 0) / 100 + ")" }} />
      </div>
    </div>
  );
}

export function TransferList({
  files,
  onChange,
  onPreview,
}: {
  files: TelegramFile[];
  onChange: () => void;
  onPreview: (file: TelegramFile) => void;
}) {
  useLocale();
  const { settings } = useSettings();
  const { data } = useSWR<StorageInfo>("/storage");
  const rates = useTransferMeter();
  const [selected, setSelected] = useState(new Set<string>());
  const [expanded, setExpanded] = useState(new Set<string>());
  const selectable = useMemo(
    () => files.filter((file) => file.uniqueId),
    [files],
  );
  const chosen = useMemo(
    () => selectable.filter((file) => selected.has(identity(file))),
    [selectable, selected],
  );
  const all = selectable.length > 0 && chosen.length === selectable.length;
  const list = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const measure = () =>
      setMargin(
        (list.current?.getBoundingClientRect().top ?? 0) + window.scrollY,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);
  const key = useCallback((index: number) => identity(files[index]!), [files]);
  const virtual = useWindowVirtualizer({
    count: files.length,
    getItemKey: key,
    estimateSize: () => 80,
    scrollMargin: margin,
    overscan: 7,
    useFlushSync: false,
  });
  const anchor = useRef<{ id: string; top: number } | null>(null);
  useLayoutEffect(() => {
    // A completed task can disappear above the viewport during a live transfer.
    const previous = anchor.current;
    if (previous && window.scrollY > margin) {
      const index = files.findIndex((file) => identity(file) === previous.id);
      const offset =
        index < 0
          ? undefined
          : virtual.getVirtualItems().find((item) => item.index === index)
              ?.start;
      if (
        offset !== undefined &&
        Math.abs(offset - window.scrollY - previous.top) > 1
      )
        window.scrollTo(0, offset - previous.top);
    }
  }, [files, margin, virtual]);
  useEffect(() => {
    function remember() {
      const row = virtual
        .getVirtualItems()
        .find((item) => item.start >= window.scrollY);
      anchor.current = row
        ? { id: String(row.key), top: row.start - window.scrollY }
        : null;
    }
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [virtual, files]);
  function toggle(current: Set<string>, id: string) {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  }
  return (
    <div className="transfers">
      <div className="transfer-header">
        <label className="tick">
          <input
            type="checkbox"
            aria-label={t("Select loaded tasks")}
            disabled={!selectable.length}
            checked={all}
            ref={(node) => {
              if (node) node.indeterminate = !!chosen.length && !all;
            }}
            onChange={() =>
              setSelected(
                new Set(all ? [] : selectable.map(identity)),
              )
            }
          />
        </label>
        {chosen.length ? (
          <div className="batch-toolbar">
            <span>{t("{count} selected", { count: chosen.length })}</span>
            <TaskActions
              files={chosen}
              batch
              onChange={() => {
                setSelected(new Set());
                onChange();
              }}
            />
            <button onClick={() => setSelected(new Set())}>
              {t("Clear selection")}
            </button>
          </div>
        ) : (
          <>
            <span>{t("File name")}</span>
            <span>{t("Download progress")}</span>
            <span>{t("Actions")}</span>
          </>
        )}
      </div>
      <div
        ref={list}
        className="relative"
        style={{ height: virtual.getTotalSize() }}
      >
        {virtual.getVirtualItems().map((row) => {
          const file = files[row.index]!;
          const id = identity(file);
          const open = expanded.has(id);
          const toggleDetails = () => setExpanded((prev) => toggle(prev, id));
          const live =
            file.downloadStatus === "downloading"
              ? rates.get(file.uniqueId)
              : undefined;
          const bytes = live?.bytes ?? file.downloadedSize ?? 0;
          const completedPath =
            file.downloadStatus === "completed" ? file.localPath : undefined;
          const path = completedPath || directory(data, file.chatId);
          const group =
            data?.chatFolders?.[file.chatId] ??
            (file.downloadStatus === "completed"
              ? file.localPath?.split("/").at(-2)
              : undefined);
          const name = displayFileName(file) || t("Unnamed attachment");
          return (
            <div
              key={row.key}
              ref={virtual.measureElement}
              data-index={row.index}
              className="task-row"
              data-selected={selected.has(id)}
              style={{
                transform: "translateY(" + (row.start - margin) + "px)",
              }}
            >
              <label className="tick">
                <input
                  aria-label={t("Select {name}", { name })}
                  type="checkbox"
                  disabled={!file.uniqueId}
                  checked={selected.has(id)}
                  onChange={() => setSelected((prev) => toggle(prev, id))}
                />
              </label>
              <button
                className="task-file"
                aria-label={name}
                onClick={() => onPreview(file)}
                type="button"
                title={name}
              >
                <div aria-hidden="true" className="tgflow-cover">
                  <FilePreview file={file} className="object-cover" />
                </div>
                <span className="min-w-0">
                  <span dir="auto" className="block truncate font-medium">
                    {name}
                  </span>
                  <span className="mt-1 flex min-w-0 gap-2 text-[12.5px] text-muted-foreground">
                    {group && <span className="truncate">{group}</span>}
                    <span className="shrink-0 tabular-nums">
                      {group && "· "}
                      {file.size > 0 ? prettyBytes(file.size) : "—"}
                    </span>
                  </span>
                </span>
              </button>
              <div className="task-state">
                <Progress
                  file={file}
                  bytes={bytes}
                  speed={live?.speed ?? 0}
                  bits={settings?.speedUnits === "bits"}
                  expanded={open}
                  onToggle={toggleDetails}
                />
              </div>
              <div className="task-controls">
                <TaskActions files={[file]} onChange={onChange} />
                <button
                  className="task-expand"
                  aria-label={t("Details for {name}", { name })}
                  aria-expanded={open}
                  onClick={toggleDetails}
                >
                  {open ? <ChevronDown /> : <ChevronRight />}
                </button>
              </div>
              {open && (
                <div className="task-details">
                  <p className="font-medium text-foreground">{name}</p>
                  <p>
                    {prettyBytes(bytes || 0)} /{" "}
                    {file.size > 0 ? prettyBytes(file.size) : t("Unknown total size")} ·{" "}
                    {t("Chat")} {file.chatId}
                  </p>
                  {path &&
                    (completedPath || data?.chatFolders?.[file.chatId] ? (
                      <FilePath path={path} />
                    ) : (
                      <p>{path}</p>
                    ))}
                  {file.downloadStatus === "error" && (
                    <>
                      {file.errorMessage && (
                        <p className="mt-2 font-medium text-foreground">
                          {translateError(file.errorMessage)}
                        </p>
                      )}
                      <p>
                        {file.errorCode?.includes("STORAGE")
                          ? t(
                              "Check free space and write access on the download volume, then retry.",
                            )
                          : t(
                              "Check the account and original message, then retry.",
                            )}
                      </p>
                      <p className="mt-1 text-xs">
                        {[
                          file.errorCode,
                          file.errorAt ? formatDate(file.errorAt) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
