"use client";

import Link from "next/link";
import useSWR from "swr";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";

export default function About() {
  useLocale();
  const { data, error } = useSWR<{ version: string }, Error>("/version");

  return (
    <section className="max-w-2xl" aria-labelledby="about-tgflow">
      <h2 id="about-tgflow" className="mb-3 text-xl font-semibold">
        TGFlow
      </h2>
      <dl className="divide-y border-y">
        <div className="flex items-center justify-between gap-4 py-4">
          <dt className="text-sm text-muted-foreground">
            {t("Current version")}
          </dt>
          <dd className="font-mono text-sm">
            {error ? t("Unavailable") : (data?.version ?? t("Loading"))}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-4">
          <dt className="text-sm text-muted-foreground">{t("Author")}</dt>
          <dd className="text-sm">{"Jarvis2f"}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
        <Link
          className="underline-offset-4 hover:underline"
          href="https://github.com/chinahhy/tgflow"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </Link>
        <Link
          className="underline-offset-4 hover:underline"
          href="https://github.com/jarvis2f/telegram-files/releases"
          target="_blank"
          rel="noreferrer"
        >
          {t("Upstream releases")}
        </Link>
      </div>
    </section>
  );
}
