"use client";
import { displayFileName, fileIdentity } from "@/lib/file-identity";
import useSWR from "swr";
import { CheckCircle2, TriangleAlert, RefreshCw } from "lucide-react";
import { PageHeading } from "@/components/app-shell";
import { FilePath } from "@/components/transfer-list";
import { Button } from "@/components/ui/button";
import { TaskActions } from "@/components/task-actions";
import { useLocale } from "@/hooks/use-locale";
import { formatDate, t, translateError } from "@/lib/i18n";
import type { TelegramFile } from "@/lib/types";
import Link from "next/link";

type Result = { files: TelegramFile[] };
export default function Activity() {
  useLocale();
  const done = useSWR<Result, Error>(
    "/files?offline=true&taskOnly=true&downloadStatus=completed&sort=completion_date&order=desc",
  );
  const failed = useSWR<Result, Error>(
    "/files?offline=true&taskOnly=true&downloadStatus=error",
  );
  function refresh() {
    void done.mutate();
    void failed.mutate();
  }
  return (
    <div className="max-w-5xl">
      <PageHeading
        title={t("Activity")}
        description={t(
          "Recent completions and unresolved failures from download records.",
        )}
      >
        <Button variant="outline" onClick={refresh}>
          <RefreshCw />
          {t("Refresh")}
        </Button>
      </PageHeading>
      {[failed, done].map((result, index) => {
        const error = index === 0;
        const Icon = error ? TriangleAlert : CheckCircle2;
        const files = result.data?.files ?? [];
        return (
          <section key={index} className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold">
                {t(error ? "Needs attention" : "Recently completed")}
              </h2>
              <Link
                href={error ? "/downloads?downloadStatus=error" : "/files"}
                className="text-sm text-primary"
              >
                {t("View all")} →
              </Link>
            </div>
            {result.error ? (
              <p role="alert">{translateError(result.error.message)}</p>
            ) : result.isLoading ? (
              <p>{t("Loading...")}</p>
            ) : !files.length ? (
              <p className="border-t py-5 text-sm text-muted-foreground">
                {t(error ? "No failed downloads" : "No completed files yet")}
              </p>
            ) : (
              files.slice(0, 10).map((file) => {
                const date = error ? file.errorAt : file.completionDate;
                return (
                  <div
                    key={fileIdentity(file)}
                    className="flex items-center gap-3 border-t py-4 text-sm"
                  >
                    <Icon
                      className={
                        "size-4 shrink-0 " +
                        (error
                          ? "text-destructive"
                          : "text-[hsl(var(--success))]")
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        title={file.fileName}
                        className="break-all font-medium"
                      >
                        {displayFileName(file)}
                      </p>
                      {date ? (
                        <time className="text-xs text-muted-foreground">
                          {formatDate(date)}
                        </time>
                      ) : null}
                      {error ? (
                        <p className="break-all text-destructive">
                          {file.errorMessage
                            ? translateError(file.errorMessage)
                            : t("No failure reason was recorded")}
                        </p>
                      ) : (
                        file.localPath && <FilePath path={file.localPath} />
                      )}
                    </div>
                    {error && (
                      <div className="task-controls">
                        <TaskActions files={[file]} onChange={refresh} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>
        );
      })}
    </div>
  );
}
