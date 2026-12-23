import { createContext, useContext, useState } from "react";
import { currentUser } from "./dashboard";
import { fileTypeOf, idsWithContents, workshopItems, type RepositoryItem } from "./workshop";

type WorkshopItems = {
  items: RepositoryItem[];
  /** Files only (no folders), for search and counts. */
  files: RepositoryItem[];
  addFile: (file: File, parentId: string | null) => void;
  addFolder: (name: string, parentId: string | null) => void;
  renameItem: (id: string, name: string) => void;
  /** Deleting a folder also deletes everything inside it. */
  deleteItem: (id: string) => void;
};

function formatNow(now: Date) {
  return `Today, ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

const WorkshopItemsContext = createContext<WorkshopItems | null>(null);

/** Holds the Workshop files in memory, so changes last until the page reloads. */
export function WorkshopItemsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState(workshopItems);

  function addFile(file: File, parentId: string | null) {
    const now = new Date();
    const item: RepositoryItem = {
      id: `upload-${now.getTime()}`,
      name: file.name,
      type: fileTypeOf(file.name),
      parentId,
      sizeBytes: file.size,
      version: 1,
      updatedBy: currentUser.name,
      updatedAt: formatNow(now),
    };

    setItems((current) => [...current, item]);
  }

  function addFolder(name: string, parentId: string | null) {
    const now = new Date();
    const folder: RepositoryItem = {
      id: `folder-${now.getTime()}`,
      name,
      type: "Folder",
      parentId,
      updatedBy: currentUser.name,
      updatedAt: formatNow(now),
    };

    setItems((current) => [...current, folder]);
  }

  function renameItem(id: string, name: string) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, name, type: item.type === "Folder" ? "Folder" : fileTypeOf(name) }
          : item
      )
    );
  }

  function deleteItem(id: string) {
    setItems((current) => {
      const deleted = idsWithContents(current, id);
      return current.filter((item) => !deleted.has(item.id));
    });
  }

  const files = items.filter((item) => item.type !== "Folder");

  return (
    <WorkshopItemsContext value={{ items, files, addFile, addFolder, renameItem, deleteItem }}>
      {children}
    </WorkshopItemsContext>
  );
}

export function useWorkshopItems() {
  const context = useContext(WorkshopItemsContext);
  if (!context) throw new Error("useWorkshopItems must be used inside WorkshopItemsProvider");
  return context;
}
