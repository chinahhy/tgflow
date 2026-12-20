"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Link2, LoaderCircle } from "lucide-react";
import prettyBytes from "pretty-bytes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/hooks/use-locale";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import { POST, request } from "@/lib/api";
import { t, translateError } from "@/lib/i18n";
import type { TelegramFile } from "@/lib/types";

function messageLink(input: string) {
  try {
    const url = new URL(input.trim());
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.hostname === "t.me" &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^\/.+\/\d+\/?$/.test(url.pathname)
    ) {
      return url.href;
    }
  } catch {
    // Invalid or incomplete links are handled in the form.
  }
}

function canDownload(file: TelegramFile) {
  return (
    Boolean(file.uniqueId) &&
    (file.downloadStatus === "idle" || file.downloadStatus === "error")
  );
}

const existingStatus = {
  idle: "Not Download",
  downloading: "Downloading",
  paused: "Paused",
  completed: "Completed",
  error: "Download failed",
} as const;

export function DownloadLinkForm({ onQueued }: { onQueued: () => void }) {
  useLocale();
  const linkId = useId();
  const accountId = useId();
  const { getAccounts, isLoading } = useTelegramAccount();
  const accounts = getAccounts("active");
  const [chosenAccount, setChosenAccount] = useState("");
  const account =
    accounts.find((item) => item.id === chosenAccount) ??
    (accounts.length === 1 ? accounts[0] : undefined);
  const [link, setLink] = useState("");
  const [result, setResult] = useState<{
    account: string;
    files: TelegramFile[];
  }>();
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [failures, setFailures] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<"inspect" | "download">();
  const [error, setError] = useState("");
  const [queued, setQueued] = useState(0);
  const attachments =
    result?.account === account?.id ? result?.files : undefined;
  const selected =
    attachments?.filter(
      (file) => canDownload(file) && selection.has(file.uniqueId),
    ) ?? [];

  function clearResult() {
    setResult(undefined);
    setSelection(new Set());
    setFailures({});
    setError("");
    setQueued(0);
  }

  async function inspect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const url = messageLink(link);
    if (!url) {
      setError(t("Enter a valid Telegram message link"));
      return;
    }
    if (!account) {
      setError(t("Select the Telegram account for this link"));
      return;
    }
    clearResult();
    setPending("inspect");
    try {
      const query = new URLSearchParams({ link: encodeURIComponent(url) });
      const data = await request<{ files: TelegramFile[] }>(
        "/telegram/" +
          encodeURIComponent(account.id) +
          "/chat/-1/files?" +
          query,
      );
      const files = [
        ...new Map(data.files.map((file) => [file.uniqueId, file])).values(),
      ];
      setResult({ account: account.id, files });
      setSelection(
        new Set(files.filter(canDownload).map((file) => file.uniqueId)),
      );
    } catch {
      setError(
        t(
          "Could not read this message. Check the link and the account's access.",
        ),
      );
    } finally {
      setPending(undefined);
    }
  }

  async function startDownloads() {
    if (!account || !selected.length || pending) return;
    setPending("download");
    setFailures({});
    setQueued(0);
    const outcomes = await Promise.allSettled(
      selected.map((file) =>
        POST("/" + encodeURIComponent(account.id) + "/file/start-download", {
          telegramId: file.telegramId,
          fileId: file.id,
          chatId: file.chatId,
          messageId: file.messageId,
          uniqueId: file.uniqueId,
        }),
      ),
    );
    const started = new Set<string>();
    const failed = new Map<string, string>();
    for (const [index, outcome] of outcomes.entries()) {
      const file = selected[index]!;
      if (outcome.status === "fulfilled") {
        started.add(file.uniqueId);
      } else {
        const reason: unknown = outcome.reason;
        failed.set(
          file.uniqueId,
          reason instanceof Error
            ? translateError(reason.message)
            : t("Download failed"),
        );
      }
    }
    setFailures(Object.fromEntries(failed));
    setSelection(new Set(failed.keys()));
    if (started.size) {
      setQueued(started.size);
      setResult(
        (current) =>
          current && {
            ...current,
            files: current.files.map((file) =>
              started.has(file.uniqueId)
                ? { ...file, downloadStatus: "downloading" }
                : file,
            ),
          },
      );
      onQueued();
    }
    if (
      started.size === selected.length &&
      selected.length === attachments?.length
    ) {
      setResult(undefined);
      setLink("");
    }
    setPending(undefined);
  }

  return (
    <section aria-label={t("Add a Telegram download")} className="space-y-4">
      <form
        onSubmit={(event) => void inspect(event)}
        className="space-y-4"
        noValidate
      >
        <div
          className={
            accounts.length === 1
              ? "sr-only"
              : "flex flex-wrap items-center gap-3 text-sm"
          }
        >
          {accounts.length > 0 ? (
            <>
              <label htmlFor={accountId} className="text-muted-foreground">
                {t("Using account")}
              </label>
              <select
                id={accountId}
                tabIndex={accounts.length === 1 ? -1 : 0}
                value={account?.id ?? ""}
                onChange={(event) => {
                  setChosenAccount(event.target.value);
                  clearResult();
                }}
                disabled={Boolean(pending)}
                className="h-9 max-w-full rounded-[10px] border border-input bg-background px-3 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                {accounts.length > 1 && (
                  <option value="" disabled>
                    {t("Select account ...")}
                  </option>
                )}
                {accounts.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name || item.id}
                  </option>
                ))}
              </select>
            </>
          ) : isLoading ? (
            <span role="status" className="text-muted-foreground">
              {t("Loading accounts…")}
            </span>
          ) : (
            <Button variant="link" asChild className="h-auto p-0">
              <Link href="/accounts">
                {t("Sign in to a Telegram account to download")}
              </Link>
            </Button>
          )}
        </div>
        <div className="link-entry">
          <label htmlFor={linkId} className="sr-only">
            {t("Telegram message link")}
          </label>
          <div className="relative min-w-0">
            <Link2
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={linkId}
              type="text"
              inputMode="url"
              value={link}
              disabled={Boolean(pending)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? linkId + "-error" : undefined}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                setLink(event.target.value);
                clearResult();
              }}
              placeholder={t("Paste a Telegram link")}
              className="h-11 border-0 bg-transparent pl-11 text-base shadow-none focus-visible:ring-0 md:text-[15px]"
            />
          </div>
          <Button
            type="submit"
            disabled={Boolean(pending) || accounts.length === 0}
            className="h-10 rounded-lg px-3 shadow-none sm:px-5"
          >
            {pending === "inspect" && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {t("View attachments")}
          </Button>
        </div>
        {error && (
          <p
            id={linkId + "-error"}
            role="alert"
            className="text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
      </form>
      {attachments && (
        <div className="space-y-3 pt-1">
          {attachments.length === 0 ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("This message has no downloadable attachments")}
            </p>
          ) : (
            <>
              <h2 className="text-base font-semibold">
                {t("Message attachments")}
              </h2>
              <ul className="divide-y rounded-xl border border-border">
                {attachments.map((file) => {
                  const name = file.fileName || t("Unnamed attachment");
                  const available = canDownload(file);
                  return (
                    <li
                      key={file.uniqueId}
                      className="flex items-center gap-3 px-3 py-3"
                    >
                      <Checkbox
                        aria-label={name}
                        checked={selection.has(file.uniqueId)}
                        disabled={Boolean(pending) || !available}
                        onCheckedChange={(checked) => {
                          setSelection((current) => {
                            const next = new Set(current);
                            if (checked) next.add(file.uniqueId);
                            else next.delete(file.uniqueId);
                            return next;
                          });
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium">
                          {name}
                        </p>
                        {failures[file.uniqueId] && (
                          <p
                            role="alert"
                            className="mt-1 text-xs text-red-700 dark:text-red-300"
                          >
                            {failures[file.uniqueId]}
                          </p>
                        )}
                        {!available && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t(existingStatus[file.downloadStatus])}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {prettyBytes(file.size || 0)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {attachments.some(canDownload) && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={!selected.length || Boolean(pending)}
                    onClick={() => void startDownloads()}
                  >
                    {pending === "download" && (
                      <LoaderCircle
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    {t("Download {count} selected files", {
                      count: selected.length,
                    })}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {queued > 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("Added {count} files to the download queue", { count: queued })}
        </p>
      )}
    </section>
  );
}
