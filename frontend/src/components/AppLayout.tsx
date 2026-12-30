import {
  BookMarkedIcon,
  ChartLineIcon,
  HouseIcon,
  LayersIcon,
  type LucideIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { currentUser } from "../data/dashboard";
import { roleLabels } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";
import Dropdown from "./Dropdown";
import GlobalSearch from "./GlobalSearch";
import NotificationsMenu from "./NotificationsMenu";
import Status from "./Status";

type NavItem = {
  label: string;
  icon: LucideIcon;
  to?: string;
};

const navItems: NavItem[] = [
  { label: "Overview", icon: HouseIcon, to: "/" },
  { label: "Repositories", icon: BookMarkedIcon, to: "/repositories" },
  { label: "Activity", icon: ChartLineIcon, to: "/activity" },
];

const footerItems: NavItem[] = [
  { label: "Members & access", icon: UsersIcon, to: "/members" },
  { label: "Workspace settings", icon: SettingsIcon },
];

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
            <SidebarTrigger
              aria-label="Open navigation menu"
              aria-haspopup="dialog"
              className="md:hidden"
            />
            <GlobalSearch workspaceName={current.name} />
          </div>

          <div className="flex items-center gap-3">
            <NotificationsMenu />
            <Avatar role="img" aria-label={`Signed in as ${currentUser.name}`}>
              <AvatarFallback>{currentUser.name.charAt(0)}</AvatarFallback>
            </Avatar>
          </div>
        </header>

        <Status
          loading={preview === "loading"}
          error={
            preview === "error"
              ? "Could not load this page. Check your connection."
              : undefined
          }
          onRetry={() => setParams({})}
        >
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname closes the mobile menu whenever the route changes.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2">
          <SidebarTrigger aria-label="Close navigation" className="md:hidden" />
          <div className="flex items-center gap-2 p-2">
            <LayersIcon className="size-4" aria-hidden="true" />
            <span className="font-display text-base">DocStack</span>
          </div>
        </div>
        <Dropdown
          label="Switch workspace"
          value={current.id}
          onChange={select}
          options={workspaces.map((w) => ({
            value: w.id,
            label: w.name,
            hint: roleLabels[w.role],
          }))}
        />
      </SidebarHeader>
      <SidebarSeparator className="mx-0" />

      <SidebarContent>
        <nav aria-label="Primary">
          <SidebarGroup>
            <SidebarGroupContent>
              <NavMenu items={navItems} pathname={pathname} />
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarSeparator className="mx-0" />
      <SidebarFooter>
        <NavMenu items={footerItems} pathname={pathname} />
      </SidebarFooter>
    </Sidebar>
  );
}

function NavMenu({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <SidebarMenu className="gap-2">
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
              <SidebarMenuButton disabled>{content}</SidebarMenuButton>
            </SidebarMenuItem>
          );
        }

        const isActive = isCurrentRoute(item.to, pathname);
        return (
          <SidebarMenuItem key={item.label}>
            <SidebarMenuButton
              render={
                <Link
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                />
              }
              isActive={isActive}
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
