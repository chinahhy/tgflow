"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  MessagesSquare,
  History,
  UsersRound,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
  FolderOpen,
  Radio,
  Settings,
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
  { href: "/", label: "Download center", icon: Download },
  { href: "/automations", label: "Subscriptions", icon: Radio },
  { href: "/chats", label: "Chat files", icon: MessagesSquare },
  { href: "/files", label: "Downloaded files", icon: FolderOpen },
  { href: "/activity", label: "Activity", icon: History },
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
          : "/accounts"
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
            "flex h-11 shrink-0 items-center gap-3 rounded-[10px] px-3 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-[15px]",
            activePath === href && "bg-primary/10 font-medium text-primary",
            href === "/settings" && "mt-4",
            compact && "justify-center px-2",
          )}
        >
          <Icon
            className="size-[19px] shrink-0"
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
      <span className="brand-mark">
        <Send aria-hidden="true" />
      </span>
      {!compact && (
        <span className="text-[22px] font-semibold tracking-tight">TGFlow</span>
      )}
    </Link>
  );
  const controls = (compact: boolean, mobile = false) => (
    <div
      role="group"
      aria-label={t("Application controls")}
      className={cn(
        "application-controls mt-auto shrink-0 border-t p-3",
        compact && "px-2",
        mobile && "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
      )}
    >
      <Link
        onClick={() => setMobileOpen(false)}
        href="/accounts"
        aria-current={activePath === "/accounts" ? "page" : undefined}
        aria-label={t("Telegram accounts")}
        title={t("Telegram accounts")}
        className={cn(
          "flex h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-accent aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary",
          compact && "justify-center",
        )}
      >
        <UsersRound className="size-[18px] shrink-0" />
        <span className={compact ? "sr-only" : ""}>
          {t("Telegram accounts")}
        </span>
      </Link>
      <div
        className={cn(
          "flex items-center justify-between gap-1 px-1 pt-2 text-muted-foreground",
          compact && "flex-col",
        )}
      >
        <LanguageSwitcher compact />
        <ThemeToggleButton />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("Log out")}
          title={t("Log out")}
          disabled={loggingOut}
          onClick={() => {
            setLoggingOut(true);
            void logout().finally(() => setLoggingOut(false));
          }}
        >
          <LogOut aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
  return (
    <div className="tgflow-shell flex min-h-dvh bg-background text-foreground">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-border/70 bg-[hsl(var(--sidebar))] md:flex",
          collapsed ? "w-[76px]" : "w-[clamp(204px,16vw,246px)]",
        )}
      >
        <div
          className={cn(
            "flex h-[86px] shrink-0 items-center justify-between gap-2 px-5",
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
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {links(collapsed)}
        </div>
        {controls(collapsed)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center gap-2 border-b px-3 md:hidden">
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
          className="workspace mx-auto max-w-[1600px] px-4 pt-5 md:px-8 md:pt-9 xl:px-12"
        >
          <div className="page-in" key={pathname}>
            {children}
          </div>
        </main>
        <div className="quick-nav md:hidden">
          {navigation.slice(0, 4).map(({ icon: Icon, label, href }) => (
            <Link
              key={href}
              href={href}
              aria-current={activePath === href ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              {t(label)}
            </Link>
          ))}
        </div>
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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight md:text-[29px]">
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
