import {
  ActivityIcon,
  HistoryIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";
import AppLayout from "../components/AppLayout";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import { Item, ItemContent, ItemMedia } from "../components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group";
import { type ActivityKind, activityLog } from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";

const filters: ("All" | ActivityKind)[] = [
  "All",
  "Uploads",
  "Restores",
  "Deletions",
  "Members",
];

const icons = {
  Uploads: UploadIcon,
  Restores: HistoryIcon,
  Deletions: Trash2Icon,
  Members: UsersIcon,
};

export default function ActivityPage() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const { current } = useWorkspace();
  const entries = (current.id === "w1" ? activityLog : []).filter(
    (entry) => filter === "All" || entry.kind === filter,
  );

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
        <h1 className="font-display text-2xl">Activity</h1>
        <ToggleGroup
          aria-label="Filter activity"
          variant="outline"
          className="max-w-full flex-wrap"
          value={[filter]}
          onValueChange={([value]) => {
            const next = filters.find((option) => option === value);
            if (next) setFilter(next);
          }}
        >
          {filters.map((option) => (
            <ToggleGroupItem key={option} value={option}>
              {option}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {entries.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ActivityIcon />
              </EmptyMedia>
              <EmptyTitle>No activity here yet.</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ol className="flex flex-col gap-2">
            {entries.map((entry) => {
              const Icon = icons[entry.kind];
              return (
                <li key={entry.id}>
                  <Item variant="outline">
                    <ItemMedia variant="icon">
                      <Icon />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                      <p className="[overflow-wrap:anywhere]">
                        <strong>{entry.actor}</strong> {entry.text}
                      </p>
                    </ItemContent>
                    <time className="text-xs text-muted-foreground">
                      {entry.time}
                    </time>
                  </Item>
                </li>
              );
            })}
          </ol>
        )}
      </main>
    </AppLayout>
  );
}
