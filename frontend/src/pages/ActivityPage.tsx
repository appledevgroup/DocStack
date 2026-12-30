import { useState } from "react";
import AppLayout from "../components/AppLayout";
import { type ActivityKind, activityLog } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";

const filters: ("All" | ActivityKind)[] = [
  "All",
  "Uploads",
  "Restores",
  "Deletions",
  "Members",
];

export default function ActivityPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const { current } = useWorkspace();
  const entries = (current.id === "w1" ? activityLog : []).filter(
    (entry) => filter === "All" || entry.kind === filter,
  );

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
        <h1 className="font-display text-[28px] leading-9">Activity</h1>
        <div
          role="group"
          aria-label="Filter activity"
          className="flex flex-wrap gap-2"
        >
          {filters.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              onClick={() => setFilter(option)}
              className={`rounded-full border px-3.5 py-1.5 text-label-md ${filter === option ? "border-secondary-border bg-secondary-container text-on-secondary-container" : "border-outline bg-surface text-on-surface-muted"}`}
            >
              {option}
            </button>
          ))}
        </div>
        {entries.length === 0 && (
          <p className="text-body text-on-surface-muted">
            No activity here yet.
          </p>
        )}
        <ol className="divide-y divide-outline border-y border-outline">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap justify-between gap-2 py-4 text-body"
            >
              <p>
                <span className="font-semibold">{entry.actor}</span>{" "}
                {entry.text}
              </p>
              <time className="text-on-surface-muted">{entry.time}</time>
            </li>
          ))}
        </ol>
      </main>
    </AppLayout>
  );
}
