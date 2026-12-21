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
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";
export default function AutomationsPage() {
  useLocale();
  const params = useSearchParams();

  const { data } = useSWR<AutomationChatOverview[]>("/automations/chats");
  const editing =
    params.has("chatId") || params.has("new") || data?.length === 0;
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
      {editing ? <AutomationWorkspace /> : <AutomationOverview />}
    </div>
  );
}
