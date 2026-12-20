"use client";
import useSWR from "swr";
import type { AutomationChatOverview } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeading } from "@/components/app-shell";
import { AutomationWorkspace } from "@/components/automation-workspace";
import { AutomationOverview } from "@/components/automation-overview";
import { AutomationGuide } from "@/components/automation-guide";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";
export default function AutomationsPage() {
  useLocale();
  const params = useSearchParams();

  const { data } = useSWR<AutomationChatOverview[]>("/automations/chats");
  const editing =
    params.has("chatId") || params.has("new") || data?.length === 0;
  const tab = params.get("tab") === "guide" ? "guide" : "rules";
  return (
    <div>
      <PageHeading title={t("Subscriptions")}>
        {editing && data?.length ? (
          <Button variant="outline" asChild>
            <Link href="/automations">{t("Back to subscriptions")}</Link>
          </Button>
        ) : (
          !editing && (
            <Button asChild>
              <Link href="/automations?new=1">
                <Plus />
                {t("Add subscription")}
              </Link>
            </Button>
          )
        )}
      </PageHeading>
      <Tabs
        value={tab}
        onValueChange={(value) => {
          const url = new URL(window.location.href);
          url.searchParams.set("tab", value);
          url.hash = "";
          window.history.replaceState(null, "", url);
        }}
      >
        <TabsList className="mb-6">
          <TabsTrigger value="rules">{t("Configured chats")}</TabsTrigger>
          <TabsTrigger value="guide">{t("Setup guide")}</TabsTrigger>
        </TabsList>
        <TabsContent
          value="rules"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {editing && <AutomationWorkspace />}
          <AutomationOverview />
        </TabsContent>
        <TabsContent value="guide">
          <AutomationGuide />
        </TabsContent>
      </Tabs>
    </div>
  );
}
