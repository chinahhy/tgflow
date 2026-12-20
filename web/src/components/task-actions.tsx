"use client";
import { fileIdentity } from "@/lib/file-identity";
import { useState } from "react";
import {
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  X,
  ArrowDown,
} from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "./ui/dialog";
import type { TelegramFile } from "@/lib/types";
import { POST } from "@/lib/api";
import { t, translateError } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";
import { useToast } from "@/hooks/use-toast";

const operations = {
  pause: { label: "Pause", icon: Pause, endpoint: "toggle-pause-download" },
  resume: { label: "Resume", icon: Play, endpoint: "toggle-pause-download" },
  retry: { label: "Retry", icon: RotateCcw, endpoint: "start-download" },
  start: { label: "Download", icon: ArrowDown, endpoint: "start-download" },
  cancel: { label: "Cancel download", icon: X, endpoint: "cancel-download" },
};
type Operation = keyof typeof operations;
function applicable(file: TelegramFile, op: Operation) {
  switch (op) {
    case "cancel":
      return (
        file.downloadStatus === "downloading" ||
        file.downloadStatus === "paused"
      );
    case "pause":
      return file.downloadStatus === "downloading";
    case "resume":
      return file.downloadStatus === "paused";
    case "retry":
      return file.downloadStatus === "error";
    case "start":
      return file.downloadStatus === "idle";
  }
}
export function TaskActions({
  files,
  onChange,
  batch = false,
}: {
  files: TelegramFile[];
  onChange: () => void;
  batch?: boolean;
}) {
  useLocale();
  const { toast } = useToast();
  const [pending, setPending] = useState<Operation>();
  const [confirm, setConfirm] = useState<TelegramFile[]>();
  const confirmedIds = new Set(confirm?.map(fileIdentity));
  const cancellable = confirm
    ? files.filter(
        (file) =>
          confirmedIds.has(fileIdentity(file)) && applicable(file, "cancel"),
      )
    : [];
  async function run(op: Operation, targets: TelegramFile[]) {
    if (pending || !targets.length) return;
    setPending(op);
    try {
      const descriptors = targets.map(
        ({ id: fileId, telegramId, uniqueId, chatId, messageId }) => ({
          fileId,
          telegramId,
          uniqueId,
          chatId,
          messageId,
        }),
      );
      const options =
        op === "pause" || op === "resume" ? { isPaused: op === "pause" } : {};
      const endpoint = operations[op].endpoint;
      if (batch || targets[0]?.source === "SEED")
        await POST("/files/" + endpoint + "-multiple", {
          files: descriptors,
          ...options,
        });
      else
        await POST("/" + targets[0]!.telegramId + "/file/" + endpoint, {
          ...descriptors[0],
          ...options,
        });
      if (batch || op === "cancel" || op === "retry")
        toast({
          variant: "success",
          description: t("{action} action completed", {
            action: t(operations[op].label),
          }),
        });
    } catch (error) {
      toast({
        variant: "error",
        description: translateError(
          error instanceof Error ? error.message : String(error),
        ),
      });
    } finally {
      setConfirm(undefined);
      setPending(undefined);
      onChange();
    }
  }
  return (
    <>
      {(Object.keys(operations) as Operation[]).map((op) => {
        const targets = files.filter(
          (file) => file.uniqueId && applicable(file, op),
        );
        if (!targets.length) return null;
        const { label, icon: Icon } = operations[op];
        return (
          <Button
            key={op}
            type="button"
            variant="ghost"
            size="sm"
            title={t(label)}
            className={batch ? "batch-action" : "task-action"}
            data-action={op}
            aria-label={t(label)}
            disabled={!!pending}
            onClick={() =>
              op === "cancel" ? setConfirm(targets) : void run(op, targets)
            }
          >
            {pending === op ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Icon />
            )}
            {batch ? (
              <span>
                {t(label)} · {targets.length}
              </span>
            ) : op === "retry" ? (
              t(label)
            ) : null}
          </Button>
        );
      })}
      <Dialog
        open={!!confirm && cancellable.length > 0}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirm(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {t("Cancel {count} downloads?", { count: cancellable.length })}
          </DialogTitle>
          <DialogDescription>
            {t("This stops the selected transfers. Completed files are kept.")}
          </DialogDescription>
          <div className="max-h-40 overflow-y-auto break-all text-sm">
            {cancellable.map((file) => (
              <p key={fileIdentity(file)}>{file.fileName}</p>
            ))}
          </div>
          <DialogFooter className="gap-2 sm:space-x-0">
            <DialogClose asChild>
              <Button variant="outline" disabled={!!pending}>
                {t("Keep downloading")}
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={!!pending}
              onClick={() => void run("cancel", cancellable)}
            >
              {t("Confirm cancellation")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
