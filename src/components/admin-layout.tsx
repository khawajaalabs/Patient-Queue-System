import { GlobalSearch } from "@/components/final-operations";
import { ClinicSwitcher, useClinicContext } from "@/providers/clinic-provider";
import { ProtectedRoute } from "@/components/protected-route";
import { useAuth } from "@/providers/auth-provider";
import { logout } from "@/services/auth";
import { runAction } from "@/services/queue";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, LayoutGrid, LogOut, Monitor, Settings, Users, Menu } from "lucide-react";
import { Logo, LiveDot } from "@/components/qc";
import { useQueue } from "@/lib/queue-store";
import { cn } from "@/lib/utils";
import { Notifications, QueueBoundary } from "@/components/queue-feedback";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

const navGroups = [
  {
    label: "Workspace",
    items: [
      { to: "/admin", label: "Home", icon: LayoutGrid, exact: true },
      { to: "/admin/patients", label: "Patients", icon: Users },
    ],
  },
  {
    label: "Clinics & Team",
    items: [
      { to: "/admin/clinics", label: "Clinics", icon: LayoutGrid },
      { to: "/admin/staff", label: "Staff", icon: Users },
    ],
  },
  {
    label: "Insights",
    items: [{ to: "/admin/reports", label: "Reports", icon: Settings }],
  },
] as const;
function AdminNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const { selected } = useClinicContext();
  return (
    <nav className="mt-8 space-y-6">
      {navGroups.map((group) => (
        <div className="space-y-1" key={group.label}>
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
            {group.label}
          </p>
          {group.items.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              preload="intent"
              onClick={onNavigate}
              activeOptions={{ exact: "exact" in n }}
              className="relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition hover:bg-sidebar-accent"
              activeProps={{
                className:
                  "!bg-sidebar-accent !text-sidebar-accent-foreground font-medium before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary",
              }}
            >
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
        </div>
      ))}
      {selected !== "all" && (
        <a
          href={`/public-display?clinicId=${encodeURIComponent(selected === "all" ? "northstar" : selected)}`}
          target="_blank"
          onClick={onNavigate}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 hover:bg-sidebar-accent"
        >
          <Monitor className="size-4" />
          Public display
        </a>
      )}
    </nav>
  );
}
export function AdminLayout() {
  return (
    <ProtectedRoute role="admin">
      <AdminLayoutContent />
    </ProtectedRoute>
  );
}
function AdminLayoutContent() {
  const { profile } = useAuth();
  const { selected } = useClinicContext();
  const initials =
    profile?.fullName
      .split(/\s+/)
      .map((n) => n[0])
      .slice(0, 2)
      .join("") ?? "";
  const { open, clinic, queueDate } = useQueue();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const date = new Date(`${queueDate}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen overflow-y-auto w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex">
        <Logo className="px-2" />
        <p className="mt-2 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
          Clinic Operations
        </p>
        <AdminNavigation />
        <button
          aria-label="Sign out"
          onClick={() => void runAction(logout, "Signed out.")}
          className="mt-auto flex w-full items-center gap-3 rounded-xl border-t border-sidebar-border p-2 pt-5 text-left hover:bg-sidebar-accent"
        >
          <div className="grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-accent-foreground">
            {initials}
          </div>
          <div className="text-sm leading-tight">
            <div className="font-medium">{profile?.fullName}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">Doctor / Administrator</div>
          </div>
        </button>
      </aside>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 bg-sidebar">
          <SheetHeader>
            <SheetTitle>
              <Logo />
            </SheetTitle>
            <SheetDescription>Clinic staff navigation</SheetDescription>
          </SheetHeader>
          <div className="mt-5 rounded-lg border border-border p-2">
            <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
              Current clinic
            </p>
            <ClinicSwitcher all />
          </div>
          <AdminNavigation onNavigate={() => setMenu(false)} />
          <button
            className="mt-8 block rounded-lg px-3 py-3 text-sm"
            onClick={() => {
              setMenu(false);
              void runAction(logout, "Signed out.");
            }}
          >
            {profile?.fullName} · Sign out
          </button>
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur md:gap-4 md:px-8">
          <button
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
            className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <Logo className="[&>span]:hidden sm:[&>span]:inline lg:hidden" />
          <div className="hidden items-center text-sm lg:flex">
            <span className="font-medium">{selected === "all" ? "All Clinics" : clinic.name}</span>
            <span className="ml-3 inline-flex items-center gap-1.5 text-muted-foreground">
              <CalendarDays className="size-3.5" />
              {date}
            </span>
          </div>
          <div className="hidden min-w-0 max-w-40 sm:block">
            <ClinicSwitcher all />
          </div>
          <span
            className={cn(
              "ml-auto hidden sm:inline-flex shrink-0 items-center gap-2 rounded-full px-2 py-1 text-xs font-medium sm:px-3",
              open ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
            )}
          >
            {open ? <LiveDot /> : <span className="size-2 rounded-full bg-current" />}
            {open ? "Queue open" : "Queue closed"}
          </span>
          <GlobalSearch />
          <Notifications role="admin" />
          <button
            aria-label="Logout"
            title="Logout"
            className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-muted"
            onClick={() => void runAction(logout, "Signed out.")}
          >
            <LogOut className="size-4" />
            <span className="sr-only">Logout</span>
          </button>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-8 md:px-8 md:py-10"
        >
          {!["/admin/queue", "/admin/live-queue", "/admin/history"].includes(pathname) ? (
            <Outlet />
          ) : (
            <QueueBoundary kind={pathname === "/admin" || pathname === "/admin/" ? "hero" : "list"}>
              {selected === "all" && ["/admin/queue", "/admin/live-queue"].includes(pathname) ? (
                <p className="surface p-6">Choose a clinic above to manage its queue.</p>
              ) : (
                <Outlet />
              )}
            </QueueBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
