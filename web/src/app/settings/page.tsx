"use client";

import useSWR from "swr";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { ChevronDown, Copy, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import { StorageLine } from "@/components/storage-line";
import SettingsForm from "@/components/settings-form";
import FileStatistics from "@/components/file-statistics";
import Proxys from "@/components/proxys";
import About from "@/components/about";
import DebugTelegramMethod from "@/components/debug-telegram-method";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AccountSelect from "@/components/account-select";
import { Button } from "@/components/ui/button";
import { useTelegramAccount } from "@/hooks/use-telegram-account";
import { useLocale } from "@/hooks/use-locale";
import { t, translateError } from "@/lib/i18n";

export default function SettingsPage() {
  useLocale();
  const params = useSearchParams();
  const accounts = useTelegramAccount();
  const [, copyToClipboard] = useCopyToClipboard();
  const proxyAccounts = accounts.getAccounts();
  const proxyAccount =
    proxyAccounts.find((account) => account.id === params.get("id")) ??
    (proxyAccounts.length === 1 ? proxyAccounts[0] : undefined);
  const storage = useSWR<{
    appRoot: string;
    downloadRoot: string;
    filesRoot: string;
  }>("/storage");
  const primaryChoices = [
    { value: "general", label: "General" },
    { value: "storage", label: "Storage" },
    { value: "proxys", label: "Proxys" },
  ];
  const moreChoices = [
    { value: "statistics", label: "Statistics" },
    { value: "api", label: "API" },
    { value: "about", label: "About" },
  ];
  const tab = [...primaryChoices, ...moreChoices].some(
    (choice) => choice.value === params.get("tab"),
  )
    ? params.get("tab")!
    : "general";
  const navigate = (change: Record<string, string>) => {
    const url = new URL(window.location.href);
    Object.entries(change).forEach(([key, value]) =>
      url.searchParams.set(key, value),
    );
    window.history.replaceState(null, "", url);
  };
  return (
    <div>
      <PageHeading title={t("Settings")}>
        <Button asChild variant="outline" className="shadow-none">
          <Link href="/accounts">
            <Users aria-hidden="true" />
            {t("Account management")}
          </Link>
        </Button>
      </PageHeading>
      <Tabs value={tab} onValueChange={(value) => navigate({ tab: value })}>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <TabsList className="h-auto max-w-full flex-wrap justify-start">
            {primaryChoices.map((choice) => (
              <TabsTrigger key={choice.value} value={choice.value}>
                {t(choice.label)}
              </TabsTrigger>
            ))}
            {moreChoices
              .filter((choice) => choice.value === tab)
              .map((choice) => (
                <TabsTrigger key={choice.value} value={choice.value}>
                  {t(choice.label)}
                </TabsTrigger>
              ))}
          </TabsList>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost">
                {t("More settings")}
                <ChevronDown aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup
                value={tab}
                onValueChange={(value) => navigate({ tab: value })}
              >
                {moreChoices.map((choice) => (
                  <DropdownMenuRadioItem
                    key={choice.value}
                    value={choice.value}
                  >
                    {t(choice.label)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <TabsContent
          value="general"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <SettingsForm inline />
        </TabsContent>
        <TabsContent value="storage">
          <section className="max-w-4xl space-y-4">
            <StorageLine />
            {storage.error ? (
              <p role="alert">{translateError(storage.error.message)}</p>
            ) : (
              <dl className="divide-y border-y">
                {[
                  { key: "appRoot", name: "Application state directory" },
                  { key: "downloadRoot", name: "Download directory" },
                  { key: "filesRoot", name: "Completed file path" },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <dt className="text-sm text-muted-foreground">
                      {t(item.name)}
                    </dt>
                    <dd className="break-all font-mono text-sm">
                      {item.key === "filesRoot" && storage.data
                        ? storage.data.filesRoot +
                          "/" +
                          t("Chat name/File name")
                        : (storage.data?.[
                            item.key as keyof typeof storage.data
                          ] ?? t("Loading..."))}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t(
                "Downloads are grouped by chat automatically. Duplicate names get a number. Staging stays in the hidden .tdlib folder on the download volume. Configure host paths in Docker Compose.",
              )}
            </p>
            {proxyAccounts.length > 0 && (
              <div className="space-y-3 pt-3">
                <AccountSelect
                  {...accounts}
                  includeInactive
                  accountId={proxyAccount?.id}
                  account={proxyAccount}
                  ariaLabel={t("Telegram account")}
                  handleAccountChange={(id) => navigate({ id })}
                />
                {proxyAccount?.rootPath && (
                  <dl className="border-y">
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <dt className="text-sm text-muted-foreground">
                        {t("Your root path")}
                      </dt>
                      <dd className="flex items-center gap-2 break-all font-mono text-sm">
                        {proxyAccount.rootPath}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("Copy root path")}
                          onClick={() =>
                            void copyToClipboard(proxyAccount.rootPath)
                          }
                        >
                          <Copy aria-hidden="true" />
                        </Button>
                      </dd>
                    </div>
                  </dl>
                )}
              </div>
            )}
          </section>
        </TabsContent>
        <TabsContent value="statistics">
          <div className="mb-6">
            <AccountSelect
              {...accounts}
              handleAccountChange={(id) => navigate({ id })}
            />
          </div>
          {accounts.accountId ? (
            <FileStatistics telegramId={accounts.accountId} />
          ) : (
            <p>{t("Please select an account to view statistics")}</p>
          )}
        </TabsContent>
        <TabsContent value="proxys">
          <div className="mb-6 flex flex-col gap-2">
            <AccountSelect
              {...accounts}
              includeInactive
              accountId={proxyAccount?.id}
              account={proxyAccount}
              ariaLabel={t("Telegram account")}
              handleAccountChange={(id) => navigate({ id })}
            />
            <p className="text-sm text-muted-foreground">
              {accounts.isLoading
                ? t("Loading...")
                : proxyAccounts.length === 0
                  ? t(
                      "Save a proxy profile, then choose it when adding a Telegram account.",
                    )
                  : proxyAccount
                    ? t(
                        "Apply the selected proxy to {name}. Accounts awaiting login are supported.",
                        { name: proxyAccount.name },
                      )
                    : t("Select an account before applying a proxy.")}
            </p>
            {!accounts.isLoading && proxyAccounts.length === 0 && (
              <Button asChild variant="outline" className="w-fit">
                <Link href="/accounts">{t("Go to account management")}</Link>
              </Button>
            )}
          </div>
          <Proxys
            key={proxyAccount?.id ?? "profiles"}
            telegramId={proxyAccount?.id}
            proxyName={proxyAccount?.proxy}
            enableSelect
          />
        </TabsContent>
        <TabsContent value="api">
          <DebugTelegramMethod />
        </TabsContent>
        <TabsContent value="about">
          <About />
        </TabsContent>
      </Tabs>
    </div>
  );
}
