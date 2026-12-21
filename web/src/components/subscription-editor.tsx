"use client";

import { useState } from "react";
import { useSWRConfig } from "swr";
import { LoaderCircle } from "lucide-react";
import { t, translateError } from "@/lib/i18n";
import { POST } from "@/lib/api";
import { useLocale } from "@/hooks/use-locale";
import { useTelegramChat } from "@/hooks/use-telegram-chat";
import { type TelegramChat } from "@/lib/types";
import {
  automationValidationError,
  isSubscribed,
  subscriptionDraft,
} from "@/lib/automation-settings";
import AutomationForm from "./automation-form";
import { Button } from "./ui/button";
import { StorageLine } from "./storage-line";

export function SubscriptionEditor({
  chat,
  accountId,
  saving,
  setSaving,
  onSaved,
}: {
  chat: TelegramChat;
  accountId: string;
  saving: boolean;
  setSaving: (value: boolean) => void;
  onSaved: (removed: boolean) => void;
}) {
  useLocale();
  const { reload } = useTelegramChat();
  const { mutate } = useSWRConfig();
  const [auto, setAuto] = useState(() => subscriptionDraft(chat.auto));
  const [existing, setExisting] = useState(() => isSubscribed(chat.auto));
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const removing = !isSubscribed(auto);
  async function save() {
    if (saving || saved || (!existing && removing)) return;
    const validation = automationValidationError(auto);
    if (validation) {
      setError(t(validation));
      return;
    }
    if (
      removing &&
      !window.confirm(
        t("Stop this subscription? Downloaded files will be kept."),
      )
    )
      return;
    setSaving(true);
    setError("");
    try {
      await POST(
        `/${accountId}/file/update-auto-settings?telegramId=${accountId}&chatId=${chat.id}`,
        auto,
      );
      setSaved(true);
      setExisting(!removing);
      // A refresh failure must not encourage a second write after a successful POST.
      await Promise.allSettled([reload(), mutate("/automations/chats")]);
      onSaved(removing);
    } catch (failure) {
      setError(
        translateError(
          failure instanceof Error
            ? failure.message
            : "Unable to save automation settings",
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="border-t pt-4">
        <StorageLine chat={chat.id} />
        <fieldset disabled={saving} className="mt-5 min-w-0">
          <AutomationForm
            auto={auto}
            onChange={(value) => {
              setAuto(value);
              setSaved(false);
              setError("");
            }}
          />
        </fieldset>
      </div>
      <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row-reverse sm:items-center sm:justify-between">
        <Button
          type="button"
          className="h-11 shrink-0"
          variant={existing && removing ? "destructive" : "default"}
          disabled={saving || saved || (!existing && removing)}
          onClick={() => void save()}
        >
          {saving && <LoaderCircle className="animate-spin" />}
          {existing && removing
            ? t("Stop subscription")
            : t("Save subscription")}
        </Button>
        {error ? (
          <p role="alert" className="break-all text-sm text-destructive">
            {error}
          </p>
        ) : saved ? (
          <p role="status" className="text-sm text-[hsl(var(--success))]">
            {t("Subscription saved")}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {removing
              ? existing
                ? t("All features are off. Saving will stop this subscription.")
                : t("Enable at least one feature to subscribe.")
              : t("Changes take effect after saving.")}
          </p>
        )}
      </div>
    </>
  );
}
