"use client";

import { useState, type ReactNode } from "react";
import useSWR from "swr";
import { ChevronDown } from "lucide-react";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import { allTypes, attachmentTypes } from "@/lib/automation-settings";
import {
  DuplicationPolicies,
  TransferPolices,
  type Auto,
  type AutoDownloadRule,
  type AutoTransferRule,
} from "@/lib/types";
import { AutomationFileRules } from "./automation-file-rules";
import type { StorageInfo } from "./storage-line";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

function ToggleRow({
  id,
  title,
  hint,
  checked,
  change,
}: {
  id: string;
  title: string;
  hint?: string;
  checked: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <Label className="cursor-pointer leading-6" htmlFor={id}>
          {title}
        </Label>
        {hint && (
          <p
            id={id + "-hint"}
            className="text-sm leading-5 text-muted-foreground"
          >
            {hint}
          </p>
        )}
      </div>
      <Switch
        id={id}
        checked={!!checked}
        aria-describedby={hint ? id + "-hint" : undefined}
        onCheckedChange={change}
      />
    </div>
  );
}

function Options({
  title,
  active,
  children,
}: {
  title: string;
  active: boolean;
  children: ReactNode;
}) {
  // Only use persisted settings for the initial state. Typing must not reopen a section.
  const [open, setOpen] = useState(active);
  return (
    <details
      className="group/options border-t"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden
          className="size-4 text-muted-foreground transition-transform group-open/options:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="flex min-w-0 flex-col gap-4 pb-4">{children}</div>
    </details>
  );
}

function DownloadRules({
  rule,
  change,
}: {
  rule: AutoDownloadRule;
  change: (changes: Partial<AutoDownloadRule>) => void;
}) {
  const types = rule.fileTypes;
  const all = allTypes(types);
  const filtered = !!(
    rule.extensions?.length ||
    rule.minSize != null ||
    rule.maxSize != null ||
    rule.query ||
    rule.filterExpr ||
    rule.downloadCommentFiles
  );
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium">
          {t("Filter File Types")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {(["all", ...attachmentTypes] as const).map((type) => {
            const selected =
              type === "all" ? all : !all && types.includes(type);
            return (
              <button
                type="button"
                key={type}
                aria-pressed={selected}
                className="min-h-10 grow rounded-lg border px-2 text-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:font-medium aria-pressed:text-primary sm:min-w-20 sm:grow-0"
                onClick={() => {
                  if (type === "all") change({ fileTypes: [] });
                  else if (all) change({ fileTypes: [type] });
                  else if (!selected) change({ fileTypes: [...types, type] });
                  else if (types.length > 1)
                    change({ fileTypes: types.filter((v) => v !== type) });
                }}
              >
                {type === "all" ? t("Any type") : t(type)}
              </button>
            );
          })}
        </div>
        {!all && types.includes("video") && !types.includes("file") && (
          <p className="mt-2 text-xs text-muted-foreground">
            {t("Also select File for videos sent as documents.")}
          </p>
        )}
      </fieldset>
      <ToggleRow
        id="download-history"
        title={t("Download History")}
        checked={rule.downloadHistory}
        hint={
          rule.downloadHistory
            ? t("Changing these filters will rescan matching past messages.")
            : t("New messages only")
        }
        change={(downloadHistory) => change({ downloadHistory })}
      />
      <Options active={filtered} title={t("More filters")}>
        <AutomationFileRules value={rule} onChange={change} />
        <div className="grid gap-2">
          <Label htmlFor="query-keyword">{t("Query Keyword")}</Label>
          <Input
            id="query-keyword"
            placeholder={t("All words must occur in the file name or caption")}
            value={rule.query}
            onChange={(e) => change({ query: e.target.value })}
          />
        </div>
        <ToggleRow
          id="download-comment-files"
          title={t("Download comment files")}
          checked={rule.downloadCommentFiles}
          change={(downloadCommentFiles) => change({ downloadCommentFiles })}
        />
        <div className="grid gap-2">
          <Label htmlFor="filter-expr">{t("Filter Expression")}</Label>
          <Textarea
            id="filter-expr"
            rows={2}
            placeholder={t("Example: f.size() >= 104857600")}
            value={rule.filterExpr}
            onChange={(e) => change({ filterExpr: e.target.value })}
          />
        </div>
      </Options>
    </>
  );
}

function TransferRules({
  rule,
  change,
}: {
  rule: AutoTransferRule;
  change: (changes: Partial<AutoTransferRule>) => void;
}) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="destination">
          {t("Destination folder for auto transfer")}
        </Label>
        <Input
          id="destination"
          placeholder={t("Enter a destination folder")}
          value={rule.destination}
          onChange={(e) => change({ destination: e.target.value })}
        />
        <p className="text-xs text-muted-foreground">
          {t(
            "Use a writable folder inside the container. Group by chat adds the assigned folder automatically.",
          )}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["transferPolicy", "duplicationPolicy"] as const).map((key) => {
          const transfer = key === "transferPolicy";
          return (
            <div className="grid min-w-0 gap-2" key={key}>
              <Label htmlFor={key}>
                {transfer ? t("Transfer Policy") : t("Duplication Policy")}
              </Label>
              <Select
                value={rule[key]}
                onValueChange={(value) => change({ [key]: value })}
              >
                <SelectTrigger id={key}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(transfer ? TransferPolices : DuplicationPolicies).map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {t(value)}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>
      {rule.duplicationPolicy === "OVERWRITE" && (
        <p className="text-sm text-destructive">
          {t(
            "If destination exists same name file, move and overwrite the file.",
          )}
        </p>
      )}
      {rule.duplicationPolicy === "HASH" && (
        <p className="text-sm text-muted-foreground">
          {t("Keep one copy for identical files. Rename different files.")}
        </p>
      )}
      {rule.transferPolicy === "GROUP_BY_AI" && (
        <div className="grid gap-2">
          <Label htmlFor="prompt-template">
            {t("AI Classification Prompt Template")}
          </Label>
          <Textarea
            id="prompt-template"
            value={rule.extra.promptTemplate || ""}
            onChange={(e) =>
              change({
                extra: { ...rule.extra, promptTemplate: e.target.value },
              })
            }
          />
        </div>
      )}
      <ToggleRow
        id="caption-name"
        title={t("Name files using captions")}
        checked={!!rule.useCaptionName}
        change={(useCaptionName) => change({ useCaptionName })}
        hint={t(
          "4.mp4 becomes Trip.mp4. Named files keep their title before the caption. No caption keeps the original name.",
        )}
      />
      <ToggleRow
        id="transfer-history"
        title={t("Transfer History")}
        checked={rule.transferHistory}
        change={(transferHistory) => change({ transferHistory })}
        hint={t(
          "Transfer files that are already downloaded to the specified location.",
        )}
      />
    </>
  );
}

export default function AutomationForm({
  auto,
  onChange,
}: {
  auto: Auto;
  onChange: (auto: Auto) => void;
}) {
  useLocale();
  const { data } = useSWR<StorageInfo>("/storage");
  const { download, preload, transfer } = auto;
  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex flex-col gap-5">
        <ToggleRow
          id="enable-auto-download"
          title={t("Enable Auto Download")}
          checked={download.enabled}
          change={(enabled) =>
            onChange({ ...auto, download: { ...download, enabled } })
          }
        />
        {download.enabled && (
          <DownloadRules
            rule={download.rule}
            change={(patch) =>
              onChange({
                ...auto,
                download: { ...download, rule: { ...download.rule, ...patch } },
              })
            }
          />
        )}
      </div>
      <Options
        title={t("Index and transfer")}
        active={transfer.enabled || preload.enabled || !download.enabled}
      >
        <ToggleRow
          id="enable-preload"
          title={t("Enable Preload")}
          hint={t(
            "Index chat files in advance so they can be searched offline.",
          )}
          checked={preload.enabled}
          change={(enabled) =>
            onChange({ ...auto, preload: { ...preload, enabled } })
          }
        />
        <ToggleRow
          id="enable-transfer"
          title={t("Enable Transfer")}
          hint={t("Move or rename files after download.")}
          checked={transfer.enabled}
          change={(enabled) =>
            onChange({
              ...auto,
              transfer: {
                ...transfer,
                enabled,
                rule: {
                  ...transfer.rule,
                  destination:
                    transfer.rule.destination || data?.filesRoot || "",
                },
              },
            })
          }
        />
        {transfer.enabled && (
          <TransferRules
            rule={transfer.rule}
            change={(patch) =>
              onChange({
                ...auto,
                transfer: { ...transfer, rule: { ...transfer.rule, ...patch } },
              })
            }
          />
        )}
      </Options>
    </div>
  );
}
