"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import React from "react";
import { Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { type TelegramChat } from "@/lib/types";
import UseIsMobile from "@/hooks/use-is-mobile";

interface AutoDownloadButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  auto?: TelegramChat["auto"];
}

const AutomationButton = React.forwardRef<
  HTMLButtonElement,
  AutoDownloadButtonProps
>(({ auto, className, ...props }, ref) => {
  useLocale();
  const autoEnabled =
    auto &&
    (auto.preload?.enabled || auto.download?.enabled || auto.transfer?.enabled);
  const isMobile = UseIsMobile();

  return (
    <button
      type="button"
      ref={ref}
      aria-label={t("Automation settings")}
      className={cn(
        "flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-accent",
        isMobile && "w-full",
        className,
      )}
      {...props}
    >
      <Radio
        className={cn(
          "size-4",
          autoEnabled ? "text-[hsl(var(--success))]" : "text-muted-foreground",
        )}
      />
      {t("Automation settings")}
      {autoEnabled && (
        <span className="text-xs text-[hsl(var(--success))]">
          {t("Enabled")}
        </span>
      )}
    </button>
  );
});
AutomationButton.displayName = "AutomationButton";
export { AutomationButton };
