import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import Dropdown from "./Dropdown";
import { roleLabels } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import Status from "./Status";
import {
  BellIcon,
  ChartLineIcon,
  FolderIcon,
  HouseIcon,
  LayersIcon,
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

const footerItems: NavItem[] = [
  { label: "Members & access", icon: UsersIcon, to: "/members" },
  { label: "Workspace settings", icon: SettingsIcon },
];

// Separator is w-full by default, which overflows once it has side margins.
const separatorClass = "mx-4 data-horizontal:w-auto";

/** Sidebar + top header shell for signed-in pages. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { current } = useWorkspace();
  const [params, setParams] = useSearchParams();
  // Preview only: add ?state=loading or ?state=error to any page.
  const preview = params.get("state");

  return (
    // `open` pins the desktop sidebar: SidebarTrigger is mobile only, so there
    // would be no button to bring it back after the Ctrl+B shortcut hid it.
    <SidebarProvider open>
      <AppSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b bg-background/85 px-4 backdrop-blur md:px-8">
          <div className="flex max-w-md flex-1 items-center gap-3">
            <SidebarTrigger aria-label="Open navigation menu" aria-haspopup="dialog" size="icon-lg" className="md:hidden" />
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
    </SidebarProvider>
  );
}

function AppSidebar() {
  const { workspaces, current, select } = useWorkspace();
  const { setOpenMobile } = useSidebar();
  const { pathname } = useLocation();

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  return (
    <Sidebar>
      <SidebarHeader className="gap-0 p-0">
        <div className="flex h-16 items-center gap-2 px-4">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close navigation"
            className="md:hidden"
            onClick={() => setOpenMobile(false)}
          >
            <XIcon />
          </Button>
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50"
          >
            <LayersIcon className="size-[22px] text-primary" />
            <span className="font-display text-lg tracking-tight">DocStack</span>
          </Link>
        </div>
        <SidebarSeparator className={separatorClass} />
        <div className="p-4">
          <Dropdown label="Switch workspace" value={current.id} onChange={select}
            options={workspaces.map((w) => ({ value: w.id, label: w.name, hint: roleLabels[w.role] }))} />
        </div>
        <SidebarSeparator className={separatorClass} />
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="Primary">
          <SidebarGroup>
            <NavMenu items={navItems} pathname={pathname} />
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarSeparator className={separatorClass} />
      <SidebarFooter>
        <NavMenu items={footerItems} pathname={pathname} />
      </SidebarFooter>
    </Sidebar>
  );
}

function NavMenu({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <SidebarMenu className="gap-1">
      {items.map((item) => {
        const content = (
          <>
            <item.icon />
            <span>{item.label}</span>
          </>
        );

        if (!item.to) {
          return (
            <SidebarMenuItem key={item.label} title="Coming soon">
              <SidebarMenuButton render={<span aria-disabled="true" />} className="h-10">
                {content}
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        }

        const isActive = isCurrentRoute(item.to, pathname);
        return (
          <SidebarMenuItem key={item.label}>
            <SidebarMenuButton
              render={<Link to={item.to} aria-current={isActive ? "page" : undefined} />}
              isActive={isActive}
              className="h-10"
            >
              {content}
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

/** Nested routes keep their section active, except under "/", which matches everything. */
function isCurrentRoute(to: string, pathname: string) {
  return pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary";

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