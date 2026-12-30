import { FileTextIcon, FileTypeIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import DocumentStack from "../components/DocumentStack";
import { NameModal } from "../components/Modal";
import RepositoryList from "../components/RepositoryList";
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
              className="font-display text-display-mobile text-on-canvas md:text-display"
            >
              Welcome back,
              <br />
              <span className="text-primary">{currentUser.name}</span>
            </h1>

            <div className="flex flex-col items-start gap-3">
              <span className="text-label-md text-on-surface-muted">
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
                  className="size-[24px] text-on-canvas"
                />
                <span className="font-display text-headline text-on-canvas">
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
                <Link
                  to={featuredDocument.path}
                  className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label text-on-primary transition-opacity duration-150 hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas focus-visible:outline-none"
                >
                  Open document →
                </Link>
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
          <h2 className="mr-2 font-display text-headline">Workspaces</h2>
          {workspaces.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={w.id === current.id}
              onClick={() => select(w.id)}
              className={`rounded-full border px-4 py-2 text-label ${w.id === current.id ? "border-secondary-border bg-secondary-container text-on-secondary-container" : "border-outline"}`}
            >
              {w.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="px-3 py-2 text-label text-primary hover:underline"
          >
            Create workspace
          </button>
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
          <h2
            id="top-repos-heading"
            className="font-display text-headline text-on-canvas"
          >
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
          <h2
            id="recent-activity-heading"
            className="font-display text-headline text-on-canvas"
          >
            Recent activity
          </h2>

          {current.id === "w1" && recentActivity.length > 0 ? (
            <ul className="divide-y divide-outline border-y border-outline">
              {recentActivity.map((activity) => (
                <li key={activity.id}>
                  <ActivityRow activity={activity} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body text-on-surface-muted">
              No recent activity yet.
            </p>
          )}
        </section>
      </main>
    </AppLayout>
  );
}

function ActivityRow({ activity }: { activity: Activity }) {
  const content = (
    <>
      <div className="col-span-12 flex min-w-0 items-center gap-3 sm:col-span-5">
        {activity.kind === "pdf" ? (
          <FileTypeIcon className="size-[22px] shrink-0 text-on-surface-muted" />
        ) : (
          <FileTextIcon
            fill="currentColor"
            fillOpacity={0.2}
            className="size-[22px] shrink-0 text-on-surface-muted"
          />
        )}
        <span className="truncate text-body-lg text-on-canvas">
          {activity.fileName}
        </span>
      </div>
      <span className="col-span-6 pl-9 text-body text-on-surface-muted sm:col-span-4 sm:pl-0">
        {activity.summary}
      </span>
      <span className="col-span-6 text-right text-body text-on-surface-muted tabular-nums sm:col-span-3">
        {activity.time}
      </span>
    </>
  );

  const base = "grid grid-cols-12 items-center gap-x-3 gap-y-1 px-2 py-4";

  return activity.path ? (
    <Link
      to={activity.path}
      className={`${base} transition-colors duration-150 hover:bg-surface/80 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none`}
    >
      {content}
    </Link>
  ) : (
    <div className={base}>{content}</div>
  );
}
