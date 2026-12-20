"use client";

import { useEffect } from "react";
import { StorageLine } from "./storage-line";
import { useSearchParams } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import AccountSelect from "@/components/account-select";
import ChatSelect from "@/components/chat-select";
import AutomationDialog from "@/components/automation-dialog";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import Files from "@/components/files";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";

export function ChatWorkspace() {
  useLocale();
  const accounts = useTelegramAccount();
  const params = useSearchParams();
  const accountId = params.get("id");
  const chatId = params.get("chatId");
  const active = accounts.getAccounts("active");
  const onlyId = active.length === 1 ? active[0]?.id : undefined;
  useEffect(() => {
    if (!accountId && onlyId) {
      const url = new URL(window.location.href);
      url.searchParams.set("id", onlyId);
      window.history.replaceState(null, "", url);
    }
  }, [accountId, onlyId]);
  const thread = params.get("messageThreadId");
  const link = params.get("link") ?? undefined;
  return (
    <div>
      <PageHeading title={t("Chat files")}>
        <Button variant="outline" asChild className="shadow-none">
          <Link href="/">{t("Download from a link")}</Link>
        </Button>
      </PageHeading>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <AccountSelect {...accounts} />
        <ChatSelect disabled={!accountId} />
        {chatId && !thread && <AutomationDialog />}
      </div>
      {chatId && (
        <div className="mb-4">
          <StorageLine chat={chatId} />
        </div>
      )}
      {accountId && (chatId || link) ? (
        <Files
          accountId={accountId}
          chatId={chatId ?? "-1"}
          messageThreadId={thread ? Number(thread) : undefined}
          link={link}
        />
      ) : (
        <div className="border-t py-14 text-center text-sm text-muted-foreground">
          {!accounts.isLoading && !active.length ? (
            <Link className="text-primary" href="/accounts">
              {t("Go to account management")}
            </Link>
          ) : (
            t("Select a chat to view files")
          )}
        </div>
      )}
    </div>
  );
}
