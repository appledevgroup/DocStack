import { createContext, useContext, useState } from "react";
import { useWorkshopItems } from "./WorkshopItemsContext";
import { useWorkspace } from "./WorkspaceContext";

export const slugOf = (name: string) =>
  encodeURIComponent(name.trim().toLowerCase().replace(/\s+/g, "-"));

const seed = [
  {
    workspaceId: "w1",
    name: "Workshop",
    description: "Event proposals, schedules, and planning documents.",
  },
  {
    workspaceId: "w1",
    name: "Club Handbook",
    description: "Onboarding guides, member bylaws, and team playbooks.",
  },
  {
    workspaceId: "w1",
    name: "Design Resources",
    description: "Brand templates, slide decks, and workshop handouts.",
  },
  {
    workspaceId: "w1",
    name: "Meeting Notes",
    description: "Agendas, minutes, and action items from team meetings.",
  },
  {
    workspaceId: "w2",
    name: "Brand Kit",
    description: "Logos, colours, and templates.",
  },
];

function useRepositoriesState() {
  const { current } = useWorkspace();
  const { files } = useWorkshopItems();
  const [all, setAll] = useState(seed);

  const repositories = all
    .filter((repo) => repo.workspaceId === current.id)
    .map((repo) => {
      const slug = slugOf(repo.name);
      const own = files.filter((file) => (file.repo ?? "workshop") === slug);
      return {
        ...repo,
        slug,
        path: `/repositories/${slug}`,
        fileCount: own.length,
        updatedAt: own.at(-1)?.updatedAt ?? "no uploads yet",
      };
    });

  function addRepository(name: string, description: string) {
    setAll((list) => [...list, { workspaceId: current.id, name, description }]);
  }

  return { repositories, addRepository };
}

const Context = createContext<ReturnType<typeof useRepositoriesState> | null>(
  null,
);

export function RepositoriesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <Context value={useRepositoriesState()}>{children}</Context>;
}

export function useRepositories() {
  const context = useContext(Context);
  if (!context)
    throw new Error("useRepositories must be used inside RepositoriesProvider");
  return context;
}
