import { createContext, useContext, useState } from "react";
import { getRepositories, type Repository } from "./dashboard";
import { useWorkshopItems } from "./WorkshopItemsContext";

type Repositories = {
  repositories: Repository[];
  addRepository: (name: string, description: string) => void;
};

const RepositoriesContext = createContext<Repositories | null>(null);

/** Holds created repositories in memory, so they last until the page reloads. */
export function RepositoriesProvider({ children }: { children: React.ReactNode }) {
  const { files } = useWorkshopItems();
  const [created, setCreated] = useState<Repository[]>([]);

  function addRepository(name: string, description: string) {
    setCreated((current) => [...current, { name, description, fileCount: 0, updatedAt: "Just now" }]);
  }

  return (
    <RepositoriesContext value={{ repositories: [...getRepositories(files), ...created], addRepository }}>
      {children}
    </RepositoriesContext>
  );
}

export function useRepositories() {
  const context = useContext(RepositoriesContext);
  if (!context) throw new Error("useRepositories must be used inside RepositoriesProvider");
  return context;
}
