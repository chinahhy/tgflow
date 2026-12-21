"use client";

import { useState } from "react";
import { parseExtensions } from "@/lib/automation-settings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import type { AutoDownloadRule } from "@/lib/types";

export function AutomationFileRules({
  value,
  onChange,
}: {
  value: AutoDownloadRule;
  onChange: (value: AutoDownloadRule) => void;
}) {
  useLocale();
  const [extensionsDraft, setExtensionsDraft] = useState(
    value.extensions?.join(", ") ?? "",
  );
  const sizeChange = (field: "minSize" | "maxSize", raw: string) => {
    const number = Number(raw);
    onChange({
      ...value,
      [field]: raw === "" ? undefined : Math.round(number * 1024 * 1024),
    });
  };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="auto-min-size">{t("Minimum size (MB)")}</Label>
          <Input
            id="auto-min-size"
            type="number"
            min="0"
            step="any"
            value={value.minSize == null ? "" : value.minSize / 1024 / 1024}
            onChange={(e) => sizeChange("minSize", e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="auto-max-size">{t("Maximum size (MB)")}</Label>
          <Input
            id="auto-max-size"
            type="number"
            min={value.minSize == null ? 0 : value.minSize / 1024 / 1024}
            step="any"
            value={value.maxSize == null ? "" : value.maxSize / 1024 / 1024}
            onChange={(e) => sizeChange("maxSize", e.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="auto-extensions">{t("File extensions")}</Label>
        <Input
          id="auto-extensions"
          placeholder={t("e.g. mp4, mkv, zip")}
          value={extensionsDraft}
          onChange={(e) => {
            setExtensionsDraft(e.target.value);
            onChange({ ...value, extensions: parseExtensions(e.target.value) });
          }}
        />
        <p className="text-xs text-muted-foreground">
          {t("All filters must match. Leave a field empty to skip it.")}
        </p>
      </div>
    </>
  );
}
