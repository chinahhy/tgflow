"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import {
  DownloadCloud,
  EyeOff,
  Gauge,
  Moon,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import React, { type FormEvent } from "react";
import { useSettings } from "@/hooks/use-settings";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import TimeRangeSelector from "@/components/ui/time-range-selector";
import { Switch } from "@/components/ui/switch";
import { type SettingKey } from "@/lib/types";
import { Slider } from "@/components/ui/slider";
import { TagsInput } from "@/components/ui/tags-input";
import { split } from "lodash";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";

interface SettingsSectionProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  children: React.ReactNode;
}

function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
}: SettingsSectionProps) {
  useLocale();
  return (
    <section className="space-y-2 border-b pb-4">
      <div className="flex items-start gap-2">
        <Icon
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

interface SettingRowProps {
  label: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
}

function SettingRow({
  label,
  description,
  children,
  onClick,
}: SettingRowProps) {
  useLocale();
  return (
    <div
      className="flex flex-col gap-3 px-0 py-2 sm:flex-row sm:items-center sm:justify-between"
      onClick={onClick}
    >
      <div className="min-w-0">
        <Label className={onClick ? "cursor-pointer" : undefined}>
          {label}
        </Label>
        {description && (
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsForm({
  inline = false,
}: { inline?: boolean } = {}) {
  useLocale();
  const { settings, setSetting, updateSettings } = useSettings();

  const avgSpeedIntervalOptions = [
    { value: "60", label: t("1 minute") },
    { value: "300", label: t("5 minutes") },
    { value: "600", label: t("10 minutes") },
    { value: "900", label: t("15 minutes") },
    { value: "1800", label: t("30 minutes") },
  ];

  const tdlibIdleTimeoutOptions = [
    { value: "1", label: t("1 minute") },
    { value: "5", label: t("5 minutes") },
    { value: "10", label: t("10 minutes") },
    { value: "30", label: t("30 minutes") },
    { value: "60", label: t("1 hour") },
    { value: "0", label: t("Never") },
  ];

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await updateSettings();
  };

  const handleSwitchChange = (
    key: SettingKey,
    event?: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (event && event.target instanceof HTMLInputElement) return;
    event?.stopPropagation();
    void setSetting(key, String(!(settings?.[key] === "true")));
  };

  return (
    <form
      onSubmit={handleSave}
      className={
        inline ? "flex flex-col" : "flex h-full flex-col overflow-hidden"
      }
    >
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto pr-1">
        <SettingsSection
          icon={Moon}
          title={t("TDLib sleep")}
          description={t(
            "Close idle Telegram clients to stop background disk activity",
          )}
        >
          <div className="grid gap-4 px-0 py-2 md:grid-cols-[1fr_220px] md:items-center">
            <div>
              <Label htmlFor="tdlib-idle-timeout">{t("Sleep after")}</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "TDLib restarts automatically when the account is opened. Accounts with auto download or auto preload enabled never sleep.",
                )}
              </p>
            </div>
            <Select
              value={String(settings?.tdlibIdleTimeoutMinutes ?? "0")}
              onValueChange={(value) =>
                void setSetting("tdlibIdleTimeoutMinutes", value)
              }
            >
              <SelectTrigger id="tdlib-idle-timeout">
                <SelectValue placeholder={t("Select idle timeout")} />
              </SelectTrigger>
              <SelectContent>
                {tdlibIdleTimeoutOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </SettingsSection>

        <SettingsSection
          icon={Gauge}
          title={t("Display")}
          description={t("Units and table visibility preferences")}
        >
          <SettingRow
            label={t("Speed units")}
            description={t(
              "Choose how transfer speed is displayed throughout the app.",
            )}
          >
            <RadioGroup
              value={settings?.speedUnits || "bits"}
              onValueChange={(v) => void setSetting("speedUnits", v)}
              className="group inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground"
              data-state={settings?.speedUnits || "bits"}
            >
              <label className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 group-data-[state=bits]:bg-background group-data-[state=bits]:text-foreground group-data-[state=bits]:shadow">
                {t("bits")}
                <RadioGroupItem
                  id="enspeedUnits-bits"
                  value="bits"
                  className="sr-only"
                />
              </label>
              <label className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 group-data-[state=bytes]:bg-background group-data-[state=bytes]:text-foreground group-data-[state=bytes]:shadow">
                {t("bytes")}
                <RadioGroupItem
                  id="speedUnits-bytes"
                  value="bytes"
                  className="sr-only"
                />
              </label>
            </RadioGroup>
          </SettingRow>

          <SettingRow
            label={t("Unique only")}
            description={
              <>
                {t(
                  "Show only unique files in the table. When enabled, document counts may be less precise.",
                )}
              </>
            }
            onClick={(event) => handleSwitchChange("uniqueOnly", event)}
          >
            <Switch
              id="unique-only"
              checked={settings?.uniqueOnly === "true"}
              onCheckedChange={() => handleSwitchChange("uniqueOnly")}
            />
          </SettingRow>
        </SettingsSection>

        <SettingsSection
          icon={EyeOff}
          title={t("Privacy")}
          description={t("Control how sensitive file content appears in lists")}
        >
          <SettingRow
            label={t("Always hide")}
            description={t(
              "Always hide content and extra information in the table.",
            )}
            onClick={(event) => handleSwitchChange("alwaysHide", event)}
          >
            <Switch
              id="always-hide"
              checked={settings?.alwaysHide === "true"}
              onCheckedChange={() => handleSwitchChange("alwaysHide")}
            />
          </SettingRow>

          {settings?.alwaysHide === "false" && (
            <SettingRow
              label={t("Show sensitive content")}
              description={t(
                "When disabled, sensitive content is still present but hidden behind a spoiler.",
              )}
              onClick={(event) =>
                handleSwitchChange("showSensitiveContent", event)
              }
            >
              <Switch
                id="show-sensitive-content"
                checked={settings?.showSensitiveContent === "true"}
                onCheckedChange={() =>
                  handleSwitchChange("showSensitiveContent")
                }
              />
            </SettingRow>
          )}
        </SettingsSection>

        <SettingsSection
          icon={DownloadCloud}
          title={t("Auto Download")}
          description={t("Limits and timing for automatic downloads")}
        >
          <SettingRow
            label={t("Auto load thumbnails")}
            description={t(
              "Download lightweight preview thumbnails while browsing files.",
            )}
            onClick={(event) => handleSwitchChange("thumbnailAutoLoad", event)}
          >
            <Switch
              id="thumbnail-auto-load"
              checked={settings?.thumbnailAutoLoad === "true"}
              onCheckedChange={() => handleSwitchChange("thumbnailAutoLoad")}
            />
          </SettingRow>

          <div className="px-0 py-2">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="limit">{t("Limit per account")}</Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("Maximum concurrent automatic downloads per account.")}
                </p>
              </div>
              <span className="text-muted-foreground">
                {settings?.autoDownloadLimit ?? 5} / 10
              </span>
            </div>
            <Slider
              value={[Number(settings?.autoDownloadLimit ?? 5)]}
              onValueChange={(v) => {
                void setSetting("autoDownloadLimit", String(v[0]));
              }}
              min={1}
              max={10}
              step={1}
              className="mt-4 w-full"
            />
          </div>

          <div className="grid gap-4 px-0 py-2 md:grid-cols-[1fr_220px] md:items-center">
            <div>
              <Label htmlFor="avg-speed-interval">
                {t("Average speed interval")}
              </Label>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(
                  "Longer intervals smooth the chart, but may consume more memory.",
                )}
              </p>
            </div>
            <Select
              value={String(settings?.avgSpeedInterval)}
              onValueChange={(v) => void setSetting("avgSpeedInterval", v)}
            >
              <SelectTrigger id="avg-speed-interval">
                <SelectValue placeholder={t("Select Avg Speed Interval")} />
              </SelectTrigger>
              <SelectContent>
                {avgSpeedIntervalOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3 px-0 py-2">
            <Label htmlFor="time-limited">{t("Time Limited")}</Label>
            <TimeRangeSelector
              startRequired={true}
              endRequired={true}
              includeSeconds={false}
              timeRange={
                settings?.autoDownloadTimeLimited
                  ? JSON.parse(settings.autoDownloadTimeLimited)
                  : { startTime: "00:00", endTime: "00:00" }
              }
              onTimeRangeChange={(
                startTime: string | null,
                endTime: string | null,
              ) => {
                void setSetting(
                  "autoDownloadTimeLimited",
                  JSON.stringify({
                    startTime: startTime ?? "00:00",
                    endTime: endTime ?? "00:00",
                  }),
                );
              }}
              className="max-w-md"
            />
            <p className="text-sm text-muted-foreground">
              {t("Set both values to 00:00 to disable the time window.")}
            </p>
          </div>
        </SettingsSection>

        <SettingsSection
          icon={Tags}
          title={t("Tags")}
          description={t("Reusable labels available when organizing files")}
        >
          <div className="px-0 py-2">
            <TagsInput
              maxTags={20}
              value={
                (settings?.tags?.length ?? 0) > 0
                  ? split(settings?.tags, ",")
                  : []
              }
              onChange={(tags) => void setSetting("tags", tags.join(","))}
            />
          </div>
        </SettingsSection>
      </div>
      <DialogFooter className="mt-3 gap-2 border-t bg-background pt-3">
        {!inline && (
          <DialogClose asChild>
            <Button
              className="w-full md:w-auto"
              variant="outline"
              type="button"
            >
              {t("Cancel")}
            </Button>
          </DialogClose>
        )}
        <Button className="w-full md:w-auto" type="submit">
          {t("Save settings")}
        </Button>
      </DialogFooter>
    </form>
  );
}
