import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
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
import { cn } from "@/lib/utils";
import Dropdown from "./Dropdown";
import { roleLabels } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";
import { useEffect, useState } from "react";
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
            <Avatar size="lg" role="img" aria-label={`Signed in as ${currentUser.name}`}>
              <AvatarFallback>{currentUser.name.charAt(0)}</AvatarFallback>
            </Avatar>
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

function NotificationsMenu() {
  const [all, setItems] = useState(notifications);
  const { current } = useWorkspace();
  const items = current.id === "w1" ? all : [];
  const unread = items.filter((item) => !item.read).length;

  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" size="icon-lg" className="relative" />}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <BellIcon className="size-5" />
        {unread > 0 && (
          <Badge className="absolute -top-1 -right-1 h-4 min-w-4 px-1 tabular-nums">{unread}</Badge>
        )}
      </PopoverTrigger>

      <PopoverContent align="end" sideOffset={8} className="w-[min(20rem,calc(100vw-2rem))] gap-0 p-2">
        <div className="flex items-center justify-between px-3 py-1">
          <PopoverTitle>Notifications</PopoverTitle>
          <Button
            variant="link"
            size="sm"
            className="px-0"
            disabled={unread === 0}
            onClick={() => setItems((list) => list.map((item) => ({ ...item, read: true })))}
          >
            Mark all read
          </Button>
        </div>
        <Separator />
        <ul className="divide-y">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn("flex items-start gap-2.5 px-3 py-2.5", !item.read && "bg-muted/50")}
            >
              <span
                aria-hidden="true"
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.read ? "bg-border" : "bg-primary")}
              />
              <div className="min-w-0">
                <p className="text-sm">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.time}</p>
              </div>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
