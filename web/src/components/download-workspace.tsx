"use client";

import Link from "next/link";
import useSWR, { useSWRConfig } from "swr";
import { Radio, RefreshCw, Search, WifiOff } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { DownloadLinkForm } from "@/components/download-link-form";
import { FileLibraryView } from "@/components/file-library";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFiles } from "@/hooks/use-files";
import { useLocale } from "@/hooks/use-locale";
import { useWebsocket } from "@/hooks/use-websocket";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import { StorageLine } from "./storage-line";
import type { AutomationChatOverview } from "@/lib/types";
import { t } from "@/lib/i18n";
import { useDebouncedCallback } from "use-debounce";
import { useEffect, useState } from "react";

const choices = [
  { value: "unfinished", label: "Unfinished downloads" },
  { value: "downloading", label: "Downloading" },
  { value: "paused", label: "Paused" },
  { value: "error", label: "Download failed" },
  { value: "completed", label: "Completed" },
];
function Connections() {
  useLocale();
  const { getAccounts, isLoading } = useTelegramAccount();
  const accounts = getAccounts("active");
  const { isReady, connectionStatus, reconnect, telegramConnectionState } =
    useWebsocket();
  const { data: subscriptions, error } = useSWR<
    AutomationChatOverview[],
    Error
  >("/automations/chats");
  const waiting =
    telegramConnectionState === "waitingForNetwork" ||
    telegramConnectionState?.startsWith("connecting");
  const login =
    accounts.length === 1
      ? accounts[0]?.name
      : t("{count} signed in", { count: accounts.length });
  return (
    <div className="connections">
      <Link href="/accounts" className="min-w-0">
        <i data-ok={accounts.length > 0 && !waiting && isReady} />
        <span className="truncate">
          {!accounts.length
            ? isLoading
              ? t("Loading...")
              : t("Sign in to Telegram")
            : waiting
              ? t("Telegram reconnecting")
              : accounts.length === 1 && accounts[0]?.sleeping
                ? t("sleeping")
                : telegramConnectionState === "ready"
                  ? t("Telegram connected")
                  : t("Telegram signed in")}
        </span>
        {accounts.length > 0 && (
          <span className="max-w-40 truncate text-muted-foreground">
            {login}
          </span>
        )}
      </Link>
      <Link href="/automations">
        <Radio className="size-4" />
        {error
          ? t("Subscriptions unavailable")
          : subscriptions
            ? t("{count} subscriptions", { count: subscriptions.length })
            : t("Subscriptions")}
      </Link>
      {!isReady && connectionStatus !== "Uninstantiated" && (
        <button type="button" onClick={reconnect} className="text-destructive">
          <WifiOff className="size-4" />
          {t("Reconnect live updates")}
        </button>
      )}
    </div>
  );
}

type Counts = {
  downloading: number;
  completed: number;
  paused: number;
  error: number;
  waitingMessages?: number;
};
export function DownloadWorkspace() {
  useLocale();
  const model = useFiles("-1", "-1", undefined, undefined, true);
  const { data: counts, mutate } = useSWR<Counts>("/files/count", {
    refreshInterval: 60000,
  });
  const status = model.filters.downloadStatus ?? "unfinished";
  const [query, setQuery] = useState(model.filters.search);
  useEffect(() => setQuery(model.filters.search), [model.filters.search]);
  function change(key: string, value: string) {
    const url = new URL(location.href);
    if (!value || (key === "downloadStatus" && value === "unfinished"))
      url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    window.history.replaceState(null, "", url);
  }
  const search = useDebouncedCallback(
    (value: string) => change("search", value.trim()),
    400,
  );
  const { mutate: revalidate } = useSWRConfig();
  const refresh = () => {
    void model.refresh();
    void mutate();
    void revalidate("/storage");
    void revalidate("/automations/chats");
  };
  const totals: Record<string, number | undefined> = counts
    ? {
        ...counts,
        unfinished: counts.downloading + counts.paused + counts.error,
      }
    : {};
  return (
    <div>
      <PageHeading title={t("Download center")}>
        <Connections />
      </PageHeading>
      <DownloadLinkForm onQueued={refresh} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
        <StorageLine />
        {typeof counts?.waitingMessages === "number" &&
          counts.waitingMessages > 0 && (
            <Link href="/automations">
              {t("{count} messages waiting for automation", {
                count: counts.waitingMessages,
              })}
            </Link>
          )}
      </div>
      <section className="queue" aria-labelledby="download-queue">
        <div className="queue-heading">
          <h2 id="download-queue">{t("Download queue")}</h2>
          <button
            className="rounded-md p-2 text-muted-foreground hover:bg-muted"
            aria-label={t("Refresh")}
            onClick={refresh}
          >
            <RefreshCw className="size-4" />
          </button>
          <form
            role="search"
            className="queue-search"
            onSubmit={(event) => {
              event.preventDefault();
              search.cancel();
              change("search", query.trim());
            }}
          >
            <Search className="size-4 shrink-0" />
            <input
              type="search"
              aria-label={t("Search downloads")}
              placeholder={t("Search tasks")}
              value={query}
              onCompositionStart={() => search.cancel()}
              onCompositionEnd={(event) => search(event.currentTarget.value)}
              onChange={(event) => {
                setQuery(event.target.value);
                if (!(event.nativeEvent as InputEvent).isComposing)
                  search(event.target.value);
              }}
            />
          </form>
        </div>
        <FileLibraryView
          model={model}
          tasks
          onChange={refresh}
          toolbar={
            <Tabs
              className="min-w-0 flex-1"
              value={status}
              onValueChange={(next) => change("downloadStatus", next)}
            >
              <TabsList
                className="queue-tabs no-scrollbar"
                aria-label={t("Download status")}
              >
                {choices.map(({ value, label }) => (
                  <TabsTrigger aria-label={t(label)} key={value} value={value}>
                    {t(label)}
                    {Number.isFinite(totals[value]) && (
                      <span data-alert={value === "error" && !!totals.error}>
                        {totals[value]}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }
        />
      </section>
    </div>
  );
}
