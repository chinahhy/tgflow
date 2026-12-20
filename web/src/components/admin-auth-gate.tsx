"use client";
import { t } from "@/lib/i18n";
import { useLocale } from "@/hooks/use-locale";

import { type FormEvent, type ReactNode, useState } from "react";
import { Send } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { translateError } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminSession } from "@/hooks/use-admin-session";
import { DotmTriangle2 } from "@/components/ui/dotm-triangle-2";

export function AdminAuthGate({ children }: { children: ReactNode }) {
  useLocale();
  const { status, session, sessionExpired, login, bootstrap } =
    useAdminSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "loading") {
    return (
      <main className="grid min-h-screen place-items-center bg-muted/30">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <DotmTriangle2
            size={32}
            dotSize={4}
            speed={1.4}
            opacityBase={0.1}
            opacityMid={0.4}
            opacityPeak={0.95}
            ariaLabel={t("Checking administrator session")}
          />
        </div>
      </main>
    );
  }

  if (status === "authenticated" && session) {
    return children;
  }

  const bootstrapMode = status === "bootstrap";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (bootstrapMode) {
        await bootstrap(username, password);
      } else {
        await login(username, password);
      }
      setPassword("");
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Authentication failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-muted px-4 py-6">
      <Card className="w-full max-w-[410px] rounded-2xl border-border/70 sm:px-3 sm:pb-3">
        <CardHeader>
          <div className="flex justify-end">
            <LanguageSwitcher />
          </div>
          <div className="flex justify-center pb-2">
            <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
              <span
                role="img"
                aria-label={t("Telegram Files logo")}
                className="brand-mark"
              >
                <Send />
              </span>
              TGFlow
            </div>
          </div>
          <CardTitle className="text-center">
            {bootstrapMode
              ? t("Create the first administrator")
              : t("Administrator sign in")}
          </CardTitle>
          {bootstrapMode && (
            <CardDescription className="text-center">
              {t(
                "Set a username and password for your TGFlow administrator account.",
              )}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            {sessionExpired && (
              <p
                role="alert"
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              >
                {t("Your session expired or was revoked. Sign in again.")}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="admin-username">{t("Username")}</Label>
              <Input
                id="admin-username"
                name="username"
                autoComplete="username"
                minLength={3}
                maxLength={64}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">{t("Password")}</Label>
              <Input
                id="admin-password"
                name="password"
                type="password"
                autoComplete={
                  bootstrapMode ? "new-password" : "current-password"
                }
                minLength={12}
                maxLength={256}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {translateError(error)}
              </p>
            )}
            <Button className="w-full" type="submit" disabled={busy}>
              {busy
                ? t("Please wait…")
                : bootstrapMode
                  ? t("Create administrator")
                  : t("Sign in")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
