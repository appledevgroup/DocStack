import {
  ActivityIcon,
  ArrowRightIcon,
  FileTextIcon,
  FileTypeIcon,
  PlusIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import DocumentStack from "../components/DocumentStack";
import { NameModal } from "../components/Modal";
import RepositoryList from "../components/RepositoryList";
import { Button } from "../components/ui/button";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "../components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group";
import VersionBadge from "../components/VersionBadge";
import {
  type Activity,
  currentUser,
  featuredDocument,
  recentActivity,
} from "../data/dashboard";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import { useWorkspace } from "../data/WorkspaceContext";

const TOP_REPOSITORY_COUNT = 3;

export default function HomePage() {
  const { workspaces, current, select, add } = useWorkspace();
  const { files } = useWorkshopItems();
  const { repositories } = useRepositories();
  const [creating, setCreating] = useState(false);

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-8 md:px-8">
        <section
          aria-labelledby="welcome-heading"
          className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12"
        >
          <div className="flex flex-col items-start gap-6 lg:col-span-7">
            <h1
              id="welcome-heading"
              className="font-display text-3xl text-balance sm:text-4xl"
            >
              Welcome back,{" "}
              <span className="text-primary">{currentUser.name}</span>
            </h1>

            <div className="flex flex-col items-start gap-3">
              <span className="text-sm text-muted-foreground">
                {current.id === "w1"
                  ? "Featured document"
                  : "No featured document yet"}
              </span>
              <div
                className={
                  current.id === "w1"
                    ? "flex flex-wrap items-center gap-3"
                    : "hidden"
                }
              >
                <FileTextIcon
                  fill="currentColor"
                  fillOpacity={0.2}
                  className="size-6"
                />
                <span className="font-display text-xl">
                  {featuredDocument.name}
                </span>
                <VersionBadge
                  version={
                    files.find((x) => x.id === "event-proposal")?.version ??
                    featuredDocument.version
                  }
                />
              </div>

              {current.id === "w1" && featuredDocument.path && (
                <Button
                  nativeButton={false}
                  render={<Link to={featuredDocument.path} />}
                >
                  Open document <ArrowRightIcon />
                </Button>
              )}
            </div>
          </div>

          <div className="hidden justify-center sm:flex lg:col-span-5 lg:justify-end">
            <DocumentStack />
          </div>
        </section>

        <section
          aria-label="Workspaces"
          className="flex flex-wrap items-center gap-2"
        >
          <h2 className="mr-2 font-display text-xl">Workspaces</h2>
          <ToggleGroup
            variant="outline"
            aria-label="Select workspace"
            className="max-w-full flex-wrap"
            value={[current.id]}
            onValueChange={([id]) => {
              if (id) select(id);
            }}
          >
            {workspaces.map((w) => (
              <ToggleGroupItem key={w.id} value={w.id} className="max-w-full">
                <span className="truncate">{w.name}</span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button variant="outline" onClick={() => setCreating(true)}>
            <PlusIcon />
            Create workspace
          </Button>
        </section>
        {creating && (
          <NameModal
            title="New workspace"
            label="Workspace name"
            submitLabel="Create workspace"
            onSubmit={(name) => {
              add(name);
              setCreating(false);
            }}
            onClose={() => setCreating(false)}
          />
        )}

        <section
          aria-labelledby="top-repos-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="top-repos-heading" className="font-display text-xl">
            Top repositories
          </h2>
          <RepositoryList
            variant="collapsed"
            repositories={repositories.slice(0, TOP_REPOSITORY_COUNT)}
          />
        </section>

        <section
          aria-labelledby="recent-activity-heading"
          className="flex flex-col gap-3"
        >
          <h2 id="recent-activity-heading" className="font-display text-xl">
            Recent activity
          </h2>

          {current.id === "w1" && recentActivity.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {recentActivity.map((activity) => (
                <li key={activity.id}>
                  <ActivityRow activity={activity} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <ActivityIcon />
                </EmptyMedia>
                <EmptyTitle>No recent activity yet.</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
        </section>
      </main>
    </AppLayout>
  );
}

function ActivityRow({ activity }: { activity: Activity }) {
  const Icon = activity.kind === "pdf" ? FileTypeIcon : FileTextIcon;
  return (
    <Item
      variant="outline"
      render={activity.path ? <Link to={activity.path} /> : undefined}
    >
      <ItemMedia variant="icon">
        <Icon />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{activity.fileName}</span>
        </ItemTitle>
        <ItemDescription>{activity.summary}</ItemDescription>
      </ItemContent>
      <time className="text-xs text-muted-foreground">{activity.time}</time>
    </Item>
  );
}
