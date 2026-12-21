"use client";

import Link from "next/link";
import { SubscriptionEditor } from "./subscription-editor";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { isSubscribed } from "@/lib/automation-settings";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/hooks/use-locale";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import { useTelegramChat } from "@/hooks/use-telegram-chat";
import { t } from "@/lib/i18n";
import AccountSelect from "@/components/account-select";
import ChatSelect from "@/components/chat-select";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AutomationWorkspace() {
  useLocale();
  const params = useSearchParams();

  const accountContext = useTelegramAccount();
  const { chat, isLoading } = useTelegramChat();
  const router = useRouter();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const accountId = params.get("id");
  const key = `${accountId}:${chat?.id}`;
  const accounts = accountContext.getAccounts("active");

  const onlyId = accounts.length === 1 ? accounts[0]?.id : undefined;
  const oneAccount = onlyId && (!accountId || onlyId === accountId);
  useEffect(() => {
    if (!accountId && onlyId) {
      const next = new URL(window.location.href);
      next.searchParams.set("id", onlyId);
      window.history.replaceState(null, "", next);
    }
  }, [onlyId, accountId]);

  function select(name: "id" | "chatId", value: string) {
    const next = new URLSearchParams(params.toString());
    next.set(name, value);
    if (name === "id") next.delete("chatId");
    next.delete("tab");
    const url = new URL(window.location.href);
    url.search = next.toString();
    window.history.replaceState(null, "", url);
  }

  return (
    <Card
      id="automation-editor"
      className="automation-editor mb-8 max-w-3xl scroll-mt-4 shadow-none"
    >
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="shrink-0" role="heading" aria-level={2}>
          {isSubscribed(chat?.auto)
            ? t("Edit subscription")
            : t("Add subscription")}
        </CardTitle>
        {oneAccount && (
          <span
            aria-label={t("Telegram account")}
            className="truncate text-sm text-muted-foreground"
          >
            {accounts[0]?.name}
          </span>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {!accountContext.isLoading && accounts.length === 0 ? (
          <div className="rounded-md border border-dashed p-5">
            <p className="mb-3 text-sm text-muted-foreground">
              {t(
                "Sign in to a Telegram account before configuring automation.",
              )}
            </p>
            <Button asChild>
              <Link href="/accounts">{t("Go to account management")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
              {!oneAccount && (
                <AccountSelect
                  {...accountContext}
                  disabled={saving}
                  ariaLabel={t("Telegram account")}
                  handleAccountChange={(id) => select("id", id)}
                />
              )}
              <ChatSelect
                disabled={!accountId || saving}
                onChatChange={(id) => select("chatId", id)}
              />
            </div>
            {chat && accountId ? (
              <SubscriptionEditor
                key={key}
                chat={chat}
                accountId={accountId}
                saving={saving}
                setSaving={setSaving}
                onSaved={(removed) => {
                  if (removed) {
                    toast({
                      variant: "success",
                      title: t("Subscription stopped"),
                    });
                    router.replace("/automations");
                  }
                }}
              />
            ) : isLoading ? (
              <p>{t("Loading...")}</p>
            ) : params.has("chatId") ? (
              <p role="alert">
                {t(
                  "Chat unavailable. Check the account and select the chat again.",
                )}
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}
