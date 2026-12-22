import { createContext, useContext, useState } from "react";
import { currentUser } from "./dashboard";
import { fileTypeOf, workshopItems, type RepositoryItem } from "./workshop";

type WorkshopItems = {
  items: RepositoryItem[];
  /** Files only (no folders), for search and counts. */
  files: RepositoryItem[];
  addFile: (file: File, parentId: string | null) => void;
};

const WorkshopItemsContext = createContext<WorkshopItems | null>(null);

/** Holds the Workshop files in memory, so uploads last until the page reloads. */
export function WorkshopItemsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState(workshopItems);

  function addFile(file: File, parentId: string | null) {
    const now = new Date();
    const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const item: RepositoryItem = {
      id: `upload-${now.getTime()}`,
      name: file.name,
      type: fileTypeOf(file.name),
      parentId,
      sizeBytes: file.size,
      version: 1,
      updatedBy: currentUser.name,
      updatedAt: `Today, ${time}`,
    };

    setItems((current) => [...current, item]);
  }

  const files = items.filter((item) => item.type !== "Folder");

  return (
    <WorkshopItemsContext value={{ items, files, addFile }}>
      {children}
    </WorkshopItemsContext>
  );
}

export function useWorkshopItems() {
  const context = useContext(WorkshopItemsContext);
  if (!context) throw new Error("useWorkshopItems must be used inside WorkshopItemsProvider");
  return context;
}
