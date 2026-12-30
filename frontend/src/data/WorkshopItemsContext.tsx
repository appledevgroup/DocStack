import { createContext, useContext, useState } from "react";
import { versions as proposalVersions } from "../components/VersionHistory";
import { currentUser } from "./dashboard";
import { useWorkspace } from "./WorkspaceContext";
import {
  fileTypeOf,
  idsWithContents,
  type RepositoryItem,
  workshopItems,
} from "./workshop";

export type Version = {
  version: number;
  date: string;
  uploader: string;
  changeNote: string;
  content?: string;
  blob?: Blob;
};

type WorkshopItems = {
  /** Newest first. */
  historyOf: (item: RepositoryItem) => Version[];
  addVersion: (id: string, file: File) => Promise<void>;
  restoreVersion: (id: string, version: number) => void;
  items: RepositoryItem[];
  /** Files only (no folders), for search and counts. */
  files: RepositoryItem[];
  addFile: (file: File, parentId: string | null, repo: string) => void;
  addFolder: (name: string, parentId: string | null, repo: string) => void;
  renameItem: (id: string, name: string) => void;
  /** Deleting a folder also deletes everything inside it. */
  deleteItem: (id: string) => void;
};

function formatNow(now: Date) {
  return `Today, ${now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

const WorkshopItemsContext = createContext<WorkshopItems | null>(null);

/** Holds the Workshop files in memory, so changes last until the page reloads. */
export function WorkshopItemsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { current } = useWorkspace();
  const [items, setItems] = useState(workshopItems);
  const visible = items.filter(
    (item) => (item.workspaceId ?? "w1") === current.id,
  );

  const [histories, setHistories] = useState<Record<string, Version[]>>({
    "event-proposal": proposalVersions,
  });

  function historyOf(item: RepositoryItem): Version[] {
    return (
      histories[item.id] ?? [
        {
          version: 1,
          date: item.updatedAt,
          uploader: item.updatedBy,
          changeNote: "Initial upload.",
        },
      ]
    );
  }

  const textOf = async (file: File) =>
    /\.txt$/i.test(file.name) ? await file.text() : undefined;

  function push(
    id: string,
    entry: Omit<Version, "version" | "date" | "uploader">,
  ) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const list = historyOf(item);
    const version = list[0].version + 1;
    const date = formatNow(new Date());
    setHistories((all) => ({
      ...all,
      [id]: [{ ...entry, version, date, uploader: currentUser.name }, ...list],
    }));
    setItems((all) =>
      all.map((i) =>
        i.id === id
          ? {
              ...i,
              version,
              sizeBytes: entry.blob?.size ?? i.sizeBytes,
              updatedAt: date,
              updatedBy: currentUser.name,
            }
          : i,
      ),
    );
  }

  async function addVersion(id: string, file: File) {
    push(id, {
      changeNote: "Uploaded a new version.",
      content: await textOf(file),
      blob: file,
    });
  }

  function restoreVersion(id: string, version: number) {
    const item = items.find((i) => i.id === id);
    const old = item && historyOf(item).find((v) => v.version === version);
    if (old)
      push(id, {
        changeNote: `Restored v${version}.`,
        content: old.content,
        blob: old.blob,
      });
  }

  function addFile(file: File, parentId: string | null, repo: string) {
    const now = new Date();
    const item: RepositoryItem = {
      id: `upload-${now.getTime()}`,
      name: file.name,
      repo,
      workspaceId: current.id,
      type: fileTypeOf(file.name),
      parentId,
      sizeBytes: file.size,
      version: 1,
      updatedBy: currentUser.name,
      updatedAt: formatNow(now),
    };

    setItems((current) => [...current, item]);
    void textOf(file).then((content) =>
      setHistories((all) => ({
        ...all,
        [item.id]: [
          {
            version: 1,
            date: item.updatedAt,
            uploader: item.updatedBy,
            changeNote: "Initial upload.",
            content,
            blob: file,
          },
        ],
      })),
    );
  }

  function addFolder(name: string, parentId: string | null, repo: string) {
    const now = new Date();
    const folder: RepositoryItem = {
      id: `folder-${now.getTime()}`,
      name,
      type: "Folder",
      repo,
      workspaceId: current.id,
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
          ? {
              ...item,
              name,
              type: item.type === "Folder" ? "Folder" : fileTypeOf(name),
            }
          : item,
      ),
    );
  }

  function deleteItem(id: string) {
    setItems((current) => {
      const deleted = idsWithContents(current, id);
      return current.filter((item) => !deleted.has(item.id));
    });
  }

  const files = visible.filter((item) => item.type !== "Folder");

  return (
    <WorkshopItemsContext
      value={{
        historyOf,
        addVersion,
        restoreVersion,
        items: visible,
        files,
        addFile,
        addFolder,
        renameItem,
        deleteItem,
      }}
    >
      {children}
    </WorkshopItemsContext>
  );
}

export function useWorkshopItems() {
  const context = useContext(WorkshopItemsContext);
  if (!context)
    throw new Error(
      "useWorkshopItems must be used inside WorkshopItemsProvider",
    );
  return context;
}
