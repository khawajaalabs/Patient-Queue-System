import { useState } from "react";
import { ProtectedRoute } from "@/components/protected-route";
import { useAuth } from "@/providers/auth-provider";
import { logout } from "@/services/auth";
import { runAction } from "@/services/queue";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { CalendarCheck2, Home, LogOut, Menu, Ticket, UserRound } from "lucide-react";
import { Notifications, QueueBoundary } from "@/components/queue-feedback";
import { Logo } from "@/components/qc";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import type { LucideIcon } from "lucide-react";

const primaryLinks = [
  { to: "/patient/dashboard", label: "Home", icon: Home },
  { to: "/patient/visits", label: "My Visits", icon: CalendarCheck2 },
  { to: "/patient/appointments", label: "Appointments", icon: Ticket },
] as const;
const recordLinks = [{ to: "/patient/profile", label: "My profile", icon: UserRound }] as const;

function PatientNav({
  links,
  label,
  onNavigate,
}: {
  links: readonly { to: string; label: string; icon: LucideIcon }[];
  label: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
        {label}
      </p>
      {links.map((l) => (
        <Link
          key={l.to}
          to={l.to}
          preload="intent"
          onClick={onNavigate}
          className="relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition hover:bg-sidebar-accent"
          activeProps={{
            className:
              "!bg-sidebar-accent !text-sidebar-accent-foreground font-medium before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
          }}
        >
          <l.icon className="size-4" />
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function PatientLayout() {
  return (
    <ProtectedRoute role="patient">
      <PatientLayoutContent />
    </ProtectedRoute>
  );
}
function PatientLayoutContent() {
  const { profile } = useAuth();
  const initials =
    profile?.fullName
      .split(/\s+/)
      .map((n) => n[0])
      .slice(0, 2)
      .join("") ?? "";
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const dateFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  const shortDateFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const fullDate = dateFormat.format(new Date());
  const shortDate = shortDateFormat.format(new Date());

  return (
    <div className="flex min-h-screen">
      {/* Left sidebar on desktop */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex">
        <Logo className="px-2" />
        <p className="ml-2 mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
          Patient Portal
        </p>
        <nav className="mt-8 space-y-6">
          <PatientNav links={primaryLinks} label="My care" />
          <PatientNav links={recordLinks} label="Records & settings" />
        </nav>
        <div className="mt-auto border-t border-sidebar-border pt-4">
          <div className="flex items-center gap-3 rounded-lg p-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
              {initials}
            </span>
            <span className="min-w-0 text-sm leading-tight">
              <span className="block truncate font-medium">{profile?.fullName}</span>
              <span className="block text-xs text-muted-foreground">Patient account</span>
            </span>
          </div>
          <button
            aria-label="Sign out"
            onClick={() => void runAction(logout, "Signed out.")}
            className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
          >
            <LogOut className="size-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Side navigation drawer on phones — same pattern as admin/staff */}
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 bg-sidebar">
          <SheetHeader>
            <SheetTitle>
              <Logo />
            </SheetTitle>
            <SheetDescription>Patient portal navigation</SheetDescription>
          </SheetHeader>
          <nav className="mt-6 space-y-6">
            <PatientNav links={primaryLinks} label="My care" onNavigate={() => setMenu(false)} />
            <PatientNav
              links={recordLinks}
              label="Records & settings"
              onNavigate={() => setMenu(false)}
            />
          </nav>
          <button
            className="mt-8 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
            onClick={() => {
              setMenu(false);
              void runAction(logout, "Signed out.");
            }}
          >
            <LogOut className="size-4" />
            {profile?.fullName} · Sign out
          </button>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-3 px-5 py-3 md:gap-6">
            <button
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
              className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted lg:hidden"
            >
              <Menu className="size-5" />
            </button>
            <span className="hidden text-sm font-medium text-muted-foreground sm:inline">
              {fullDate}
            </span>
            <span className="text-xs font-medium text-muted-foreground sm:hidden">{shortDate}</span>
            <Link to="/patient/dashboard" className="[&>span]:hidden sm:[&>span]:inline lg:hidden">
              <Logo />
            </Link>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <Notifications role="patient" />
              <button
                aria-label="Logout"
                title="Logout"
                onClick={() => void runAction(logout, "Signed out.")}
                className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <LogOut className="size-4" />
                <span className="sr-only">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:py-12"
        >
          <QueueBoundary kind={pathname.includes("history") ? "list" : "hero"}>
            <Outlet />
          </QueueBoundary>
        </main>
      </div>
    </div>
  );
}
