"use client";

import { PageHeading } from "@/components/app-shell";
import { DownloadLinkForm } from "@/components/download-link-form";
import { FileLibraryView } from "@/components/file-library";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFiles } from "@/hooks/use-files";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";

const choices = [
  { value: "unfinished", label: "Unfinished downloads" },
  { value: "downloading", label: "Downloading" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Completed" },
  { value: "error", label: "Download failed" },
];

export function DownloadWorkspace() {
  useLocale();
  const model = useFiles("-1", "-1", undefined, undefined, true);
  const currentStatus = model.filters.downloadStatus ?? "unfinished";

  function changeStatus(status: string) {
    const url = new URL(window.location.href);
    url.searchParams.delete("downloadStatus");
    if (status !== "unfinished") url.searchParams.set("downloadStatus", status);
    window.history.replaceState(null, "", url);
  }

  return (
    <div>
      <PageHeading title={t("Download")} />
      <DownloadLinkForm onQueued={() => void model.refresh()} />
      <section className="mt-10 md:mt-12" aria-labelledby="download-queue">
        <h2
          id="download-queue"
          className="mb-5 text-2xl font-semibold tracking-tight md:text-[28px]"
        >
          {t("Download queue")}
        </h2>
        <FileLibraryView
          model={model}
          tasks
          toolbar={
            <Tabs
              value={currentStatus === "idle" ? "unfinished" : currentStatus}
              onValueChange={changeStatus}
            >
              <TabsList
                aria-label={t("Download status")}
                className="h-auto min-h-10 flex-wrap justify-start p-1"
              >
                {choices.map((choice) => (
                  <TabsTrigger
                    key={choice.value}
                    value={choice.value}
                    className="min-h-8 px-2.5 sm:px-3.5"
                  >
                    {t(choice.label)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          }
        />
      </section>
    </div>
  );
}
