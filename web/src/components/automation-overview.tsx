"use client";
import { allTypes, readAutomation } from "@/lib/automation-settings";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Radio, RefreshCw, Search } from "lucide-react";
import useSWR from "swr";
import prettyBytes from "pretty-bytes";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import type { AutomationChatOverview } from "@/lib/types";
import { Button } from "./ui/button";
import { directory, type StorageInfo } from "./storage-line";

function Subscription({
  item,
  storage,
}: {
  item: AutomationChatOverview;
  storage?: StorageInfo;
}) {
  useLocale();
  const { getAccounts, isLoading } = useTelegramAccount();
  const account = getAccounts().find(
    (a) => String(a.id) === String(item.telegramId),
  );
  const offline = !isLoading && account?.status !== "active";
  const { download, preload, transfer } = readAutomation(item.auto);
  const state = item.auto?.state ?? 0;
  const { rule } = download;
  const features = [
    download.enabled && t("Auto Download"),
    preload.enabled && t("Preload"),
    transfer.enabled && t("Transfer"),
  ]
    .filter(Boolean)
    .join(" · ");
  const match = download.enabled
    ? [
        rule.downloadHistory
          ? t("New and past messages")
          : t("New messages only"),
        allTypes(rule.fileTypes)
          ? t("All files")
          : rule.fileTypes.map((type) => t(type)).join(" / "),
        rule.extensions?.join(", "),
        rule.query,
        rule.minSize && "≥ " + prettyBytes(rule.minSize),
        rule.maxSize && "≤ " + prettyBytes(rule.maxSize),
        rule.filterExpr,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const params = new URLSearchParams({
    id: item.telegramId,
    chatId: item.chatId,
  });
  const jobs = [
    preload.enabled ? 1 : 0,
    download.enabled && rule.downloadHistory ? 2 : 0,
    transfer.enabled && transfer.rule.transferHistory ? 4 : 0,
  ].filter(Boolean);
  const done = jobs.filter((bit) => (state & (1 << bit)) !== 0).length;
  const path = directory(storage, item.chatId);
  const title = item.chatName || item.chatId;
  return (
    <div role="row" className="subscription">
      <div role="cell" className="flex min-w-0 items-center gap-3">
        <span className="chat-initial">{[...title][0]}</span>
        <div className="min-w-0">
          <h3 className="truncate font-medium" title={title}>
            {title}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {t(item.chatType)} · {item.accountName}
          </p>
        </div>
      </div>
      <div role="cell" className="min-w-0">
        <p
          className={
            offline ? "text-destructive" : "text-[hsl(var(--success))]"
          }
        >
          {offline ? t("Sign in required") : features || t("Disabled")}
        </p>
        {download.enabled && (
          <p className="truncate text-xs text-muted-foreground" title={match}>
            {match || t("All files")}
          </p>
        )}
      </div>
      <div role="cell" className="min-w-0">
        <p className="truncate" title={path}>
          {download.enabled ? path : "—"}
        </p>
        {transfer.enabled && (
          <p className="truncate text-xs text-muted-foreground">
            → {transfer.rule.destination}
          </p>
        )}
      </div>
      <div role="cell" className="sub-edit">
        <Button variant="outline" asChild>
          <Link
            href={
              offline
                ? "/accounts"
                : "/automations?" + params.toString() + "#automation-editor"
            }
          >
            {offline ? t("Account management") : t("Edit")}
          </Link>
        </Button>
      </div>
      <details role="cell">
        <summary>
          <ChevronDown className="size-4" />
          {t("Subscription details")}
        </summary>
        <div>
          <p>
            {title} · {item.chatId}
          </p>
          <p>{features}</p>
          {download.enabled && (
            <p>
              {match || t("All files")} ·{" "}
              {rule.downloadCommentFiles
                ? t("Including comments")
                : t("Posts only")}
            </p>
          )}
          {!!jobs.length && (
            <p>
              {done} / {jobs.length} {t("historical jobs complete")}
            </p>
          )}
          {download.enabled && <p>{path}</p>}
          {transfer.enabled && (
            <p>
              {t("Transfer")} → {transfer.rule.destination}
            </p>
          )}
          <Link className="text-primary" href={"/chats?" + params.toString()}>
            {t("Chat files")} →
          </Link>
        </div>
      </details>
    </div>
  );
}
export function AutomationOverview() {
  useLocale();
  const { data, error, isLoading, mutate } = useSWR<
    AutomationChatOverview[],
    Error
  >("/automations/chats");
  const { data: storage } = useSWR<StorageInfo>("/storage");
  const [search, setSearch] = useState("");
  if (error)
    return (
      <div role="alert">
        {t("Failed to load automation overview")}{" "}
        <Button variant="outline" onClick={() => void mutate()}>
          {t("Retry")}
        </Button>
      </div>
    );
  if (isLoading) return <p>{t("Loading...")}</p>;
  if (!data?.length) return null;
  const items = data.filter((a) =>
    [a.chatId, a.accountName, a.chatName]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="mt-6">
      <div className="mb-4 flex items-center gap-2">
        <Radio className="size-5 text-primary" />
        <h2 className="font-semibold">
          {t("{count} subscriptions", { count: data.length })}
        </h2>
        <button
          className="p-2 text-muted-foreground"
          aria-label={t("Refresh")}
          onClick={() => void mutate()}
        >
          <RefreshCw className="size-4" />
        </button>
        <label className="queue-search">
          <Search className="size-4" />
          <input
            type="search"
            aria-label={t("Find chats")}
            placeholder={t("Search groups")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div role="table" aria-label={t("Configured chats")} className="border-t">
        <div role="row" className="subscription sub-header">
          {["Chat", "Rule", "Download directory", "Actions"].map((label) => (
            <span role="columnheader" key={label}>
              {t(label)}
            </span>
          ))}
        </div>
        {items.map((item) => (
          <Subscription
            key={item.telegramId + ":" + item.chatId}
            item={item}
            storage={storage}
          />
        ))}
      </div>
      {!items.length && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t("No matching subscriptions")}
        </p>
      )}
    </section>
  );
}
