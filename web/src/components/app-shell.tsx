"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Folder,
  Download,
  FileCheck,
  Workflow,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  Menu,
  Send,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LanguageSwitcher } from "@/components/language-switcher";
import ThemeToggleButton from "@/components/theme-toggle-button";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useLocale } from "@/hooks/use-locale";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useAdminSession } from "@/hooks/use-admin-session";

const navigation = [
  { href: "/", label: "Download", icon: Download },
  { href: "/chats", label: "Chat files", icon: Folder },
  { href: "/files", label: "Downloaded files", icon: FileCheck },
  { href: "/automations", label: "Automations", icon: Workflow },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const [collapsed, setCollapsed] = useLocalStorage(
    "tgflow.sidebar.collapsed",
    false,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const { logout } = useAdminSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const activePath =
    pathname === "/downloads"
      ? "/"
      : pathname === "/accounts"
        ? search.has("id")
          ? "/chats"
          : "/settings"
        : pathname;
  const links = (compact: boolean) => (
    <nav aria-label={t("Main navigation")} className="flex flex-col gap-1 px-3">
      {navigation.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setMobileOpen(false)}
          aria-current={activePath === href ? "page" : undefined}
          title={compact ? t(label) : undefined}
          className={cn(
            "flex h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-base",
            activePath === href && "bg-primary/10 font-medium text-primary",
            href === "/automations" && "mt-4",
            compact && "justify-center px-2",
          )}
        >
          <Icon
            className="size-5 shrink-0"
            strokeWidth={1.7}
            aria-hidden="true"
          />
          <span className={compact ? "sr-only" : "truncate"}>{t(label)}</span>
        </Link>
      ))}
    </nav>
  );
  const brand = (compact: boolean) => (
    <Link
      href="/"
      className="flex min-w-0 items-center gap-3"
      aria-label="TGFlow"
    >
      <Send className="size-8 shrink-0 text-primary" strokeWidth={2.3} />
      {!compact && (
        <span className="text-[26px] font-bold tracking-tight">TGFlow</span>
      )}
    </Link>
  );
  const controls = (compact: boolean, mobile = false) => (
    <div
      role="group"
      aria-label={t("Application controls")}
      className={cn(
        "mt-auto shrink-0 border-t p-3",
        compact && "px-2",
        mobile && "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
      )}
    >
      <div className={cn("flex flex-col gap-1", compact && "items-center")}>
        <LanguageSwitcher compact={compact} fullWidth={!compact} />
        <ThemeToggleButton compact={compact} />
        <Button
          type="button"
          variant="ghost"
          size={compact ? "icon" : "default"}
          className={cn(!compact && "w-full justify-start gap-3")}
          aria-label={t("Log out")}
          title={t("Log out")}
          disabled={loggingOut}
          onClick={() => {
            setLoggingOut(true);
            void logout().finally(() => setLoggingOut(false));
          }}
        >
          <LogOut aria-hidden="true" />
          {!compact && <span>{t("Log out")}</span>}
        </Button>
      </div>
    </div>
  );
  return (
    <div className="tgflow-shell flex min-h-dvh bg-background text-foreground">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border/70 bg-[hsl(var(--sidebar))] transition-[width] md:flex",
          collapsed ? "w-[76px]" : "w-[clamp(208px,18.2vw,272px)]",
        )}
      >
        <div
          className={cn(
            "flex h-[90px] shrink-0 items-center justify-between gap-2 px-5 lg:px-7",
            collapsed && "flex-col justify-center gap-1 px-2",
          )}
        >
          {brand(collapsed)}
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {links(collapsed)}
        </div>
        {controls(collapsed)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center gap-3 px-4 md:hidden">
          <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label={t("Open navigation")}
              >
                <Menu />
              </Button>
            </DialogTrigger>
            <DialogContent
              className="tgflow-shell left-0 top-0 flex h-dvh w-[280px] max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 pt-[env(safe-area-inset-top)] [&>button]:top-[max(1rem,env(safe-area-inset-top))]"
              aria-describedby={undefined}
            >
              <DialogTitle className="sr-only">
                {t("Main navigation")}
              </DialogTitle>
              <div className="flex h-20 shrink-0 items-center px-6">
                {brand(false)}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto py-1">
                {links(false)}
              </div>
              {controls(false, true)}
            </DialogContent>
          </Dialog>
          {brand(false)}
        </header>
        <main
          id="main-content"
          className="mx-auto max-w-[1540px] px-5 pb-10 pt-3 md:px-9 md:pt-[54px] xl:px-11"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 md:mb-7">
      <div className="min-w-0">
        <h1 className="text-[32px] font-bold leading-tight tracking-tight md:text-[42px]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
