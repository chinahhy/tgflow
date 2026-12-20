"use client";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";

export function AutomationGuide() {
  useLocale();
  const sections = [
    {
      title: "1. Build a searchable index",
      text: "In Subscriptions, choose an account and a chat. Enable Preload alone to index attachments without downloading their contents.",
    },
    {
      title: "2. Match the files you need",
      text: "Enable Auto Download. Set minimum and maximum size in MB and extensions such as mp4, mkv. Empty fields mean unrestricted. File-type selection refers to Telegram attachment types; choose Video and File if videos are also sent as documents.",
    },
    {
      title: "3. Choose history or new files",
      text: "Turn Download History off to start with new messages. Turn it on to scan older files as well. Keep comment downloads off unless you need discussion attachments. The same rules apply to both history and new files.",
    },
    {
      title: "4. Keep storage and names predictable",
      text: "Downloads use the assigned chat folder. Duplicate names get a number. Auto Transfer requires a writable destination mounted inside the container. Leave caption naming off to keep original names.",
    },
    {
      title: "5. Verify a small example",
      text: "Start with one chat and 1–2 concurrent downloads. Check a matching file and a non-matching file, confirm the disk location, and test pause, resume and restart before enabling a large historical scan. Download time limits are shared settings; 00:00–00:00 means unrestricted.",
    },
  ];
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      {sections.map((section) => (
        <section className="border-b pb-5" key={section.title}>
          <h2 className="mb-2 font-semibold">{t(section.title)}</h2>

          <div className="text-sm leading-7 text-muted-foreground">
            {t(section.text)}
          </div>
        </section>
      ))}
      <section>
        <h2 className="mb-2 font-semibold">
          {t("Advanced filter expression")}
        </h2>

        <div className="flex flex-col gap-3 text-sm">
          <p>{t("Example: attachments of at least 100 MiB.")}</p>
          <code className="overflow-x-auto rounded-md bg-muted p-3">
            {"f.size() >= 104857600"}
          </code>
          <p className="text-muted-foreground">
            {t(
              "The expression is optional and is combined with the visual rules.",
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
