"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import { useToast } from "@/hooks/use-toast";
import { useTelegramChat } from "@/hooks/use-telegram-chat";
import { AutomationButton } from "./automation-button";
import { SubscriptionEditor } from "./subscription-editor";
import { Skeleton } from "./ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

export default function AutomationDialog() {
  useLocale();
  const accountId = useSearchParams().get("id");
  const { chat, isLoading } = useTelegramChat();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  if (isLoading) return <Skeleton className="h-8 w-32" />;
  if (!accountId || !chat) return null;
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!saving) setOpen(v);
      }}
    >
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        <AutomationButton auto={chat.auto} />
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] overflow-y-auto md:max-w-2xl"
      >
        <DialogHeader className="min-w-0 pr-6 text-left">
          <DialogTitle className="break-all">
            {t("Subscriptions")} · {chat.name || chat.id}
          </DialogTitle>
        </DialogHeader>
        <SubscriptionEditor
          key={accountId + ":" + chat.id}
          chat={chat}
          accountId={accountId}
          saving={saving}
          setSaving={setSaving}
          onSaved={(removed) => {
            toast({
              variant: "success",
              title: removed
                ? t("Subscription stopped")
                : t("Subscription saved"),
            });
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
