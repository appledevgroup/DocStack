import Dropdown from "./Dropdown";
import { roleLabels } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import Status from "./Status";
import {
  BellIcon,
  ChartLineIcon,
  FolderIcon,
  HouseIcon,
  LayersIcon,
  MenuIcon,
  SettingsIcon,
  UsersIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import GlobalSearch from "./GlobalSearch";
import { currentUser, notifications } from "../data/dashboard";

type NavItem = {
  label: string;
  icon: LucideIcon;
  to?: string;
};

const navItems: NavItem[] = [
  { label: "Overview", icon: HouseIcon, to: "/" },
  { label: "Repositories", icon: FolderIcon, to: "/repositories" },
  { label: "Activity", icon: ChartLineIcon, to: "/activity" },
];

const activeNavClass = "border-secondary-border bg-secondary-container text-on-secondary-container";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary";

/** Sidebar + top header shell for signed-in pages. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { workspaces, current, select } = useWorkspace();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  // Preview only: add ?state=loading or ?state=error to any page.
  const preview = params.get("state");

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setSidebarOpen(false), [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSidebarOpen(false);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="flex min-h-screen bg-canvas font-body text-on-canvas">
      <aside
        id="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col justify-between border-r border-outline bg-canvas transition-[translate,visibility] duration-200 lg:visible lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex flex-col">
          <div className="flex h-16 items-center gap-3 px-5">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setSidebarOpen(false)}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-primary hover:bg-surface-elevated lg:hidden ${focusRing}`}
            >
              <XIcon className="size-[22px]" />
            </button>
            <Link to="/" className={`flex items-center gap-2.5 rounded-lg ${focusRing}`}>
              <LayersIcon className="size-[22px] text-primary" />
              <span className="font-display text-lg tracking-tight text-on-canvas">
                DocStack
              </span>
            </Link>
          </div>

          <div className="mx-4 border-t border-outline" />

          <div className="px-4 py-4">
            <Dropdown label="Switch workspace" value={current.id} onChange={select}
              options={workspaces.map((w) => ({ value: w.id, label: w.name, hint: roleLabels[w.role] }))} />
          </div>

          <div className="mx-4 mb-3 border-t border-outline" />

          <nav aria-label="Primary" className="flex flex-col gap-1.5 px-3">
            {navItems.map((item) =>
              item.to ? (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-full border px-4 py-2.5 text-label transition-colors duration-150 ${focusRing} ${
                      isActive
                        ? activeNavClass
                        : "border-transparent text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface"
                    }`
                  }
                >
                  <item.icon className="size-[20px] text-secondary" />
                  {item.label}
                </NavLink>
              ) : (
                <span
                  key={item.label}
                  aria-disabled="true"
                  title="Coming soon"
                  className="flex cursor-not-allowed items-center gap-3 rounded-full border border-transparent px-4 py-2.5 text-label text-on-surface-muted/60"
                >
                  <item.icon className="size-[20px] text-secondary/50" />
                  {item.label}
                </span>
              )
            )}
          </nav>
        </div>

        <div className="flex flex-col gap-1 border-t border-outline p-4">
          <Link to="/members" className={`flex items-center gap-3 rounded-lg px-3 py-2 text-body text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface ${focusRing}`}>
            <UsersIcon className="size-[18px]" />
            Members & access
          </Link>
          {[
            { label: "Workspace settings", icon: SettingsIcon },
          ].map((item) => (
            <span
              key={item.label}
              aria-disabled="true"
              title="Coming soon"
              className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-body text-on-surface-muted/60"
            >
              <item.icon className="size-[18px]" />
              {item.label}
            </span>
          ))}
        </div>
      </aside>

      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-canvas/80 lg:hidden"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-outline-subtle bg-canvas/85 px-4 backdrop-blur md:px-8">
          <div className="flex max-w-md flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-controls="app-sidebar"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-surface-elevated lg:hidden ${focusRing}`}
            >
              <MenuIcon className="size-[22px]" />
            </button>
            <GlobalSearch workspaceName={current.name} />
          </div>

          <div className="flex items-center gap-3">
            <NotificationsMenu />
            <span
              aria-label={`Signed in as ${currentUser.name}`}
              role="img"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-secondary-border bg-secondary-container text-label text-on-secondary-container"
            >
              {currentUser.name.charAt(0)}
            </span>
          </div>
        </header>

        <Status loading={preview === "loading"} error={preview === "error" ? "Could not load this page. Check your connection." : undefined} onRetry={() => setParams({})}>
          {children}
        </Status>
      </div>
    </div>
  );
}

function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [all, setItems] = useState(notifications);
  const { current } = useWorkspace();
  const items = current.id === "w1" ? all : [];
  const ref = useRef<HTMLDivElement>(null);
  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface ${focusRing}`}
      >
        <BellIcon className="size-[20px]" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-label-sm font-bold tabular-nums text-on-primary">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-outline bg-surface p-2 shadow-lg">
          <div className="flex items-center justify-between border-b border-outline px-3 py-2">
            <span className="text-label text-on-surface">Notifications</span>
            <button
              type="button"
              disabled={unread === 0}
              onClick={() => setItems((list) => list.map((item) => ({ ...item, read: true })))}
              className="rounded text-label-sm text-primary hover:underline disabled:opacity-50 disabled:hover:no-underline"
            >
              Mark all read
            </button>
          </div>
          <ul className="divide-y divide-outline-subtle">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex items-start gap-2.5 px-3 py-2.5 ${item.read ? "" : "bg-surface-elevated/50"}`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-outline" : "bg-primary"}`}
                />
                <div className="min-w-0">
                  <p className="text-label-md text-on-surface">{item.title}</p>
                  <p className="mt-0.5 text-label-sm text-on-surface-muted">{item.time}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}