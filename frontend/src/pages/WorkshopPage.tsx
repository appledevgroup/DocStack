import {
  BookMarkedIcon,
  EllipsisIcon,
  FileTextIcon,
  FileTypeIcon,
  FileUpIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  type LucideIcon,
  PencilIcon,
  PresentationIcon,
  SearchIcon,
  SearchXIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { ConfirmModal, NameModal } from "../components/Modal";
import UploadModal from "../components/UploadModal";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import { useWorkspace } from "../data/WorkspaceContext";
import {
  formatSize,
  type ItemType,
  idsWithContents,
  type RepositoryItem,
} from "../data/workshop";

// Uploads are simulated, and all changes are kept in memory. Download does
// nothing yet. All of them will call the files API once it is wired up.

type Filter = "all" | ItemType;

type MenuState = {
  item: RepositoryItem;
  top: number;
  left: number;
  trigger: HTMLButtonElement;
  /** Start on the first action, for menus opened with the keyboard. */
  focusFirst: boolean;
} | null;

type DialogState =
  | { kind: "new-folder" }
  | { kind: "rename" | "delete"; item: RepositoryItem }
  | null;

const MENU_WIDTH = 192;
/** Smallest gap between the menu and the edge of the window. */
const MENU_MARGIN = 8;

const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const buttonSecondary =
  "inline-flex items-center justify-center gap-2 rounded-full border border-outline bg-surface px-4 py-2 text-label text-on-surface hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary";

function iconFor(type: ItemType): {
  Icon: LucideIcon;
  className: string;
  filled: boolean;
} {
  if (type === "Folder")
    return { Icon: FolderIcon, className: "text-primary", filled: true };
  if (type === "PDF")
    return {
      Icon: FileTypeIcon,
      className: "text-on-surface-muted",
      filled: false,
    };
  if (type === "PPTX")
    return {
      Icon: PresentationIcon,
      className: "text-on-surface-muted",
      filled: false,
    };
  return { Icon: FileTextIcon, className: "text-on-canvas", filled: true };
}

export default function RepositoryPage() {
  const { repoId } = useParams();
  const { repositories } = useRepositories();
  const repository = repositories.find(
    (repo) => repo.slug === encodeURIComponent(repoId ?? ""),
  );
  if (!repository)
    return (
      <AppLayout>
        <p className="p-8 text-body">
          This repository is not in this workspace.{" "}
          <Link to="/repositories" className="text-primary underline">
            See all repositories
          </Link>
        </p>
      </AppLayout>
    );
  return <RepositoryContents key={repository.path} repository={repository} />;
}

function RepositoryContents({
  repository,
}: {
  repository: { name: string; description: string; slug: string; path: string };
}) {
  const { current, canEdit } = useWorkspace();
  const {
    items: allItems,
    addFile,
    addFolder,
    renameItem,
    deleteItem,
  } = useWorkshopItems();
  const items = allItems.filter(
    (item) => (item.repo ?? "workshop") === repository.slug,
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [chosenFilter, setFilter] = useState<Filter>("all");
  const [menu, setMenu] = useState<MenuState>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);

  const requestedFolder = searchParams.get("folder");
  const currentFolder =
    items.find(
      (item) => item.id === requestedFolder && item.type === "Folder",
    ) ?? null;

  // Folders from the repository root down to the open folder, for the breadcrumb.
  const trail: RepositoryItem[] = [];
  for (let folder = currentFolder; folder; ) {
    trail.unshift(folder);
    folder = items.find((item) => item.id === folder!.parentId) ?? null;
  }

  const locationName = currentFolder?.name ?? repository.name;
  const locationLabel = [
    repository.name,
    ...trail.map((folder) => folder.name),
  ].join(" / ");

  const folderItems = items.filter(
    (item) => item.parentId === (currentFolder?.id ?? null),
  );
  const fileTypes = Array.from(
    new Set(
      items.filter((item) => item.type !== "Folder").map((item) => item.type),
    ),
  );
  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    ...fileTypes.map((type) => ({ value: type, label: type })),
    { value: "Folder", label: "Folders" },
  ];

  // Deleting or renaming the last file of a type removes that type's filter.
  const filter = filters.some((option) => option.value === chosenFilter)
    ? chosenFilter
    : "all";

  const term = query.trim().toLowerCase();
  const visibleItems = folderItems
    .filter((item) => filter === "all" || item.type === filter)
    .filter((item) => item.name.toLowerCase().includes(term))
    .sort((a, b) => {
      if ((a.type === "Folder") !== (b.type === "Folder"))
        return a.type === "Folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  function openFolder(id: string | null) {
    setSearchParams(id ? { folder: id } : {});
    clearFilters();
  }

  function clearFilters() {
    setQuery("");
    setFilter("all");
  }

  function handleUpload(file: File) {
    addFile(file, currentFolder?.id ?? null, repository.slug);
    // An active search or filter could hide the new file.
    clearFilters();
  }

  function handleNewFolder(name: string) {
    addFolder(name, currentFolder?.id ?? null, repository.slug);
    clearFilters();
    setDialog(null);
  }

  function handleRename(item: RepositoryItem, name: string) {
    renameItem(item.id, name);
    clearFilters();
    setDialog(null);
  }

  function handleDelete(item: RepositoryItem) {
    deleteItem(item.id);
    setDialog(null);
  }

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-body text-on-surface-muted">
            <li>
              <Link
                to="/"
                className="rounded px-1 hover:text-on-surface focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
              >
                {current.name}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="px-1">Repositories</li>
            <li aria-hidden="true">/</li>
            <li>
              {trail.length === 0 ? (
                <span
                  aria-current="page"
                  className="px-1 font-medium text-on-surface"
                >
                  {repository.name}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => openFolder(null)}
                  className="rounded px-1 font-medium text-on-surface hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                >
                  {repository.name}
                </button>
              )}
            </li>
            {trail.map((folder, index) => (
              <li key={folder.id} className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                {index === trail.length - 1 ? (
                  <span
                    aria-current="page"
                    className="px-1 font-medium text-secondary"
                  >
                    {folder.name}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openFolder(folder.id)}
                    className="rounded px-1 hover:text-on-surface focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                  >
                    {folder.name}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between md:max-lg:flex-col md:max-lg:items-start">
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex items-center gap-3">
              {currentFolder ? (
                <FolderOpenIcon
                  fill="currentColor"
                  fillOpacity={0.2}
                  className="size-[28px] text-primary"
                />
              ) : (
                <BookMarkedIcon className="size-[28px] text-primary" />
              )}
              <h1 className="truncate font-display text-[28px] leading-9 text-on-canvas">
                {locationName}
              </h1>
            </div>
            <p className="text-body text-on-surface-muted">
              {currentFolder
                ? `Folder in ${repository.name}`
                : repository.description}
            </p>
          </div>

          <div
            className={canEdit ? "flex shrink-0 items-center gap-3" : "hidden"}
          >
            <button
              type="button"
              onClick={() => setDialog({ kind: "new-folder" })}
              className={buttonSecondary}
            >
              <FolderPlusIcon className="size-[18px]" />
              New folder
            </button>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className={buttonPrimary}
            >
              <FileUpIcon className="size-[18px]" />
              Upload file
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-on-surface-muted" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={`Search in ${locationName}`}
              placeholder={`Search in ${locationName}`}
              className="w-full rounded-full border border-outline bg-surface-elevated py-2 pr-4 pl-10 text-body text-on-surface placeholder:text-on-surface-muted/70 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by type"
            className="flex flex-wrap items-center gap-2"
          >
            {filters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={`rounded-full border px-3.5 py-1.5 text-label-md focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none ${
                  filter === option.value
                    ? "border-secondary-border bg-secondary-container text-on-secondary-container"
                    : "border-outline bg-surface text-on-surface-muted hover:text-on-surface"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {folderItems.length === 0 ? (
          <EmptyState
            icon={currentFolder ? FolderOpenIcon : BookMarkedIcon}
            title={
              currentFolder
                ? "This folder is empty"
                : "This repository is empty"
            }
            message={`Upload your first document to start tracking versions in ${locationLabel}.`}
            action={
              canEdit && (
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className={buttonPrimary}
                >
                  <FileUpIcon className="size-[18px]" />
                  Upload a file
                </button>
              )
            }
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon={SearchXIcon}
            title={`No matching files in ${locationName}`}
            message="Try a different name or reset the filters."
            action={
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-full border border-primary-border bg-primary-container px-5 py-2 text-label text-on-primary-container"
              >
                Clear search
              </button>
            }
          />
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-outline bg-surface">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-outline text-label-md text-on-surface-muted">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Name
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium sm:table-cell"
                  >
                    Type
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium lg:table-cell"
                  >
                    Size
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium sm:table-cell"
                  >
                    Version
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium lg:table-cell"
                  >
                    Updated by
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium sm:table-cell md:hidden lg:table-cell"
                  >
                    Last updated
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {visibleItems.map((item) => (
                  <ItemRow
                    canEdit={canEdit}
                    key={item.id}
                    item={item}
                    onOpenFolder={openFolder}
                    onOpenMenu={(trigger, { pointer, focusFirst = false }) => {
                      if (pointer) {
                        setMenu({
                          item,
                          trigger,
                          focusFirst,
                          top: pointer.y,
                          left: pointer.x,
                        });
                        return;
                      }
                      const rect = trigger.getBoundingClientRect();
                      setMenu({
                        item,
                        trigger,
                        focusFirst,
                        top: rect.bottom + 4,
                        left: Math.max(16, rect.right - MENU_WIDTH),
                      });
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {menu && (
        <RowMenu
          menu={menu}
          onClose={() => setMenu(null)}
          onRename={() => setDialog({ kind: "rename", item: menu.item })}
          onDelete={() => setDialog({ kind: "delete", item: menu.item })}
        />
      )}

      {dialog?.kind === "new-folder" && (
        <NameModal
          title="New folder"
          label="Folder name"
          submitLabel="Create folder"
          onSubmit={handleNewFolder}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "rename" && (
        <NameModal
          title={
            dialog.item.type === "Folder" ? "Rename folder" : "Rename file"
          }
          label="New name"
          submitLabel="Rename"
          initialName={dialog.item.name}
          keepExtension={dialog.item.type !== "Folder"}
          onSubmit={(name) => handleRename(dialog.item, name)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmModal
          title={
            dialog.item.type === "Folder" ? "Delete folder?" : "Delete file?"
          }
          description={deleteMessage(
            dialog.item,
            idsWithContents(items, dialog.item.id).size - 1,
          )}
          confirmLabel="Delete"
          onConfirm={() => handleDelete(dialog.item)}
          onClose={() => setDialog(null)}
        />
      )}

      {uploadOpen && (
        <UploadModal
          locationLabel={locationLabel}
          inFolder={Boolean(currentFolder)}
          onClose={() => setUploadOpen(false)}
          onUpload={handleUpload}
        />
      )}
    </AppLayout>
  );
}

function deleteMessage(item: RepositoryItem, contentCount: number) {
  if (contentCount === 0) return `“${item.name}” will be deleted.`;
  const contents =
    contentCount === 1 ? "the 1 item" : `all ${contentCount} items`;
  return `“${item.name}” and ${contents} inside it will be deleted.`;
}

function ItemRow({
  canEdit,
  item,
  onOpenFolder,
  onOpenMenu,
}: {
  canEdit: boolean;
  item: RepositoryItem;
  onOpenFolder: (id: string) => void;
  /** Opens at the pointer when given, otherwise below the trigger. */
  onOpenMenu: (
    trigger: HTMLButtonElement,
    options: { pointer?: { x: number; y: number }; focusFirst?: boolean },
  ) => void;
}) {
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { Icon, className, filled } = iconFor(item.type);
  const nameContent = (
    <>
      <Icon
        fill={filled ? "currentColor" : "none"}
        fillOpacity={0.2}
        className={`size-[20px] shrink-0 ${className}`}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-on-surface group-hover:text-primary">
          {item.name}
        </span>
        <span className="text-label-sm text-on-surface-muted sm:hidden">
          {item.type === "Folder"
            ? "Folder"
            : `v${item.version ?? 1} · ${formatSize(item.sizeBytes)}`}{" "}
          · {item.updatedAt}
        </span>
      </span>
    </>
  );
  const nameClass =
    "group flex min-w-0 items-center gap-3 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary";

  return (
    <tr
      onContextMenu={(event) => {
        if (!canEdit || !menuButtonRef.current) return;
        event.preventDefault();
        onOpenMenu(menuButtonRef.current, {
          pointer: { x: event.clientX, y: event.clientY },
        });
      }}
      className="transition-colors duration-150 hover:bg-surface-elevated/70"
    >
      <td className="w-full max-w-0 px-4 py-3.5 sm:w-auto sm:max-w-none">
        {item.type === "Folder" ? (
          <button
            type="button"
            onClick={() => onOpenFolder(item.id)}
            className={nameClass}
          >
            {nameContent}
          </button>
        ) : (
          <Link
            to={`/repositories/${item.repo ?? "workshop"}/files/${item.id}`}
            className={nameClass}
          >
            {nameContent}
          </Link>
        )}
      </td>
      <td className="hidden px-4 py-3.5 text-label-md text-on-surface-muted sm:table-cell">
        {item.type === "Folder" ? "Folder" : item.type}
      </td>
      <td className="hidden px-4 py-3.5 text-body text-on-surface-muted tabular-nums lg:table-cell">
        {formatSize(item.sizeBytes)}
      </td>
      <td className="hidden px-4 py-3.5 sm:table-cell">
        {item.version === undefined ? (
          <span className="text-on-surface-muted">—</span>
        ) : (
          <span className="rounded-full border border-secondary-border bg-secondary-container px-2.5 py-0.5 font-mono text-mono-sm whitespace-nowrap text-on-secondary-container">
            v{item.version}
          </span>
        )}
      </td>
      <td className="hidden px-4 py-3.5 text-body text-on-surface-muted lg:table-cell">
        {item.updatedBy}
      </td>
      <td className="hidden px-4 py-3.5 text-body whitespace-nowrap text-on-surface-muted tabular-nums sm:table-cell md:hidden lg:table-cell">
        {item.updatedAt}
      </td>
      <td className="px-2 py-3.5 text-right sm:px-4">
        <button
          hidden={!canEdit}
          ref={menuButtonRef}
          type="button"
          aria-label={`More actions for ${item.name}`}
          aria-haspopup="menu"
          // A click from the keyboard has a detail of 0.
          onClick={(event) =>
            onOpenMenu(event.currentTarget, { focusFirst: event.detail === 0 })
          }
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          <EllipsisIcon className="size-[20px]" />
        </button>
      </td>
    </tr>
  );
}

function RowMenu({
  menu,
  onClose,
  onRename,
  onDelete,
}: {
  menu: NonNullable<MenuState>;
  onClose: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function choose(action: () => void) {
    onClose();
    // The dialog returns focus here when it closes.
    menu.trigger.focus();
    action();
  }

  function onMenuKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Tab") {
      // Tab leaves the menu, moving on from the button that opened it.
      menu.trigger.focus();
      onClose();
      return;
    }

    const items = Array.from(
      ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    // -1 when the menu itself has focus.
    const current = items.findIndex((item) => item === document.activeElement);
    let next: number;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp")
      next = current <= 0 ? items.length - 1 : current - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;

    event.preventDefault();
    items[next]?.focus();
  }

  // Keep the whole menu on screen when it opens near an edge.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const maxTop = window.innerHeight - element.offsetHeight - MENU_MARGIN;
    const maxLeft = window.innerWidth - element.offsetWidth - MENU_MARGIN;
    element.style.top = `${Math.max(MENU_MARGIN, Math.min(menu.top, maxTop))}px`;
    element.style.left = `${Math.max(MENU_MARGIN, Math.min(menu.left, maxLeft))}px`;
  }, [menu]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: onClose only clears the menu, so a stale copy is fine.
  useEffect(() => {
    // Focusing an action can highlight it, so with a mouse focus the menu itself.
    // The arrow keys then move into the actions.
    const firstAction = ref.current?.querySelector<HTMLButtonElement>("button");
    (menu.focusFirst ? firstAction : ref.current)?.focus();

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !menu.trigger.contains(target))
        onClose();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        menu.trigger.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onClose, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onClose, true);
    };
  }, [menu]);

  const itemClass =
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-body text-on-surface hover:bg-surface focus-visible:bg-surface focus-visible:outline-none";

  return (
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      onKeyDown={onMenuKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      aria-label={`Actions for ${menu.item.name}`}
      style={{ top: menu.top, left: menu.left, width: MENU_WIDTH }}
      className="fixed z-50 rounded-2xl border border-outline bg-surface-elevated p-1.5 shadow-lg focus:outline-none"
    >
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={() => choose(onRename)}
        className={itemClass}
      >
        <PencilIcon className="size-[18px] text-on-surface-muted" />
        Rename
      </button>
      <div role="separator" className="my-1 border-t border-outline" />
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        onClick={() => choose(onDelete)}
        className={`${itemClass} text-danger hover:bg-danger-container/50 focus-visible:bg-danger-container/50`}
      >
        <Trash2Icon className="size-[18px]" />
        Delete
      </button>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  message,
  action,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-outline bg-surface p-10 text-center">
      <Icon className="size-[36px] text-on-surface-muted" />
      <h2 className="font-body text-lg font-semibold text-on-surface">
        {title}
      </h2>
      <p className="max-w-md text-body text-on-surface-muted">{message}</p>
      <div className="mt-2">{action}</div>
    </div>
  );
}
