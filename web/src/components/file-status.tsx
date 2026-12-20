"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import { type TelegramFile } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  Clock,
  Download,
  FolderSync,
  Pause,
  XCircle,
} from "lucide-react";

export const DOWNLOAD_STATUS = {
  idle: {
    icon: Clock,
    className: "bg-gray-100 text-gray-600",
    text: "Idle",
  },
  downloading: {
    icon: Download,
    className: "bg-blue-100 text-blue-600",
    text: "Downloading",
  },
  paused: {
    icon: Pause,
    className: "bg-yellow-100 text-yellow-600",
    text: "Paused",
  },
  completed: {
    icon: CheckCircle2,
    className: "bg-green-100 text-green-600",
    text: "Completed",
  },
  error: {
    icon: XCircle,
    className: "bg-red-100 text-red-600",
    text: "Error",
  },
};

export const TRANSFER_STATUS = {
  idle: {
    icon: Clock,
    className: "bg-gray-100 text-gray-600",
    text: "Idle",
  },
  transferring: {
    icon: FolderSync,
    className: "bg-blue-100 text-blue-600",
    text: "Transferring",
  },
  completed: {
    icon: CheckCircle2,
    className: "bg-green-100 text-green-600",
    text: "Transferred",
  },
  error: {
    icon: XCircle,
    className: "bg-red-100 text-red-600",
    text: "Transfer Error",
  },
};

export default function FileStatus({
  file,
  className,
}: {
  file: TelegramFile;
  className?: string;
}) {
  useLocale();
  const transfer =
    file.downloadStatus === "completed" &&
    file.transferStatus &&
    file.transferStatus !== "idle";
  const status =
    (transfer
      ? TRANSFER_STATUS[file.transferStatus!]
      : DOWNLOAD_STATUS[file.downloadStatus]) ?? DOWNLOAD_STATUS.idle;
  const Icon = status.icon;
  const color =
    status.icon === CheckCircle2
      ? "text-[hsl(var(--success))]"
      : status.icon === XCircle
        ? "text-destructive"
        : status.icon === Download || status.icon === FolderSync
          ? "text-primary"
          : "text-muted-foreground";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-xs",
        color,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {t(status.text)}
    </span>
  );
}
