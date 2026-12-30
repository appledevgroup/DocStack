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
import { Fragment, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { ConfirmModal, NameModal } from "../components/Modal";
import UploadModal from "../components/UploadModal";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import { Button } from "../components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "../components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "../components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "../components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group";
import VersionBadge from "../components/VersionBadge";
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

type DialogState =
  | { kind: "new-folder" }
  | { kind: "rename" | "delete"; item: RepositoryItem }
  | null;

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
      className: "text-muted-foreground",
      filled: false,
    };
  if (type === "PPTX")
    return {
      Icon: PresentationIcon,
      className: "text-muted-foreground",
      filled: false,
    };
  return { Icon: FileTextIcon, className: "text-foreground", filled: true };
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
        <p className="p-8 text-sm">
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
  const actionTrigger = useRef<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement>(null);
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
    const parentId = folder.parentId;
    folder = items.find((item) => item.id === parentId) ?? null;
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
    closeDialog();
  }

  function handleRename(item: RepositoryItem, name: string) {
    renameItem(item.id, name);
    clearFilters();
    closeDialog();
  }

  function handleDelete(item: RepositoryItem) {
    deleteItem(item.id);
    closeDialog();
  }

  function openAction(
    kind: "rename" | "delete",
    item: RepositoryItem,
    trigger: HTMLElement,
  ) {
    actionTrigger.current = trigger;
    setDialog({ kind, item });
  }

  function closeDialog() {
    setDialog(null);
    requestAnimationFrame(() => {
      (actionTrigger.current?.isConnected
        ? actionTrigger.current
        : mainRef.current
      )?.focus();
    });
  }

  return (
    <AppLayout>
      <main
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 md:px-8"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/" />}>
                {current.name}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>Repositories</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {trail.length === 0 ? (
                <BreadcrumbPage>{repository.name}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink
                  render={
                    <button type="button" onClick={() => openFolder(null)} />
                  }
                >
                  {repository.name}
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
            {trail.map((folder, index) => (
              <Fragment key={folder.id}>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {index === trail.length - 1 ? (
                    <BreadcrumbPage>{folder.name}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink
                      render={
                        <button
                          type="button"
                          onClick={() => openFolder(folder.id)}
                        />
                      }
                    >
                      {folder.name}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>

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
              <h1 className="truncate font-display text-2xl text-foreground">
                {locationName}
              </h1>
            </div>
            <p className="text-sm text-muted-foreground">
              {currentFolder
                ? `Folder in ${repository.name}`
                : repository.description}
            </p>
          </div>

          {canEdit && (
            <div className="flex shrink-0 items-center gap-3">
              <Button
                variant="outline"
                type="button"
                onClick={(event) => {
                  actionTrigger.current = event.currentTarget;
                  setDialog({ kind: "new-folder" });
                }}
              >
                <FolderPlusIcon />
                New folder
              </Button>
              <Button type="button" onClick={() => setUploadOpen(true)}>
                <FileUpIcon />
                Upload file
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <InputGroup className="max-w-sm flex-1">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={`Search in ${locationName}`}
              placeholder={`Search in ${locationName}`}
            />
          </InputGroup>

          <ToggleGroup
            aria-label="Filter by type"
            className="flex-wrap"
            value={[filter]}
            onValueChange={([value]) => {
              const option = filters.find((option) => option.value === value);
              if (option) setFilter(option.value);
            }}
          >
            {filters.map((option) => (
              <ToggleGroupItem
                key={option.value}
                value={option.value}
                variant="outline"
              >
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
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
                <Button type="button" onClick={() => setUploadOpen(true)}>
                  <FileUpIcon />
                  Upload a file
                </Button>
              )
            }
          />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon={SearchXIcon}
            title={`No matching files in ${locationName}`}
            message="Try a different name or reset the filters."
            action={
              <Button type="button" variant="outline" onClick={clearFilters}>
                Clear search
              </Button>
            }
          />
        ) : (
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="px-4">
                    Name
                  </TableHead>
                  <TableHead scope="col" className="hidden px-4 sm:table-cell">
                    Type
                  </TableHead>
                  <TableHead scope="col" className="hidden px-4 lg:table-cell">
                    Size
                  </TableHead>
                  <TableHead scope="col" className="hidden px-4 sm:table-cell">
                    Version
                  </TableHead>
                  <TableHead scope="col" className="hidden px-4 lg:table-cell">
                    Updated by
                  </TableHead>
                  <TableHead
                    scope="col"
                    className="hidden px-4 sm:table-cell md:hidden lg:table-cell"
                  >
                    Last updated
                  </TableHead>
                  <TableHead scope="col" className="px-4 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleItems.map((item) => (
                  <ItemRow
                    canEdit={canEdit}
                    key={item.id}
                    item={item}
                    onOpenFolder={openFolder}
                    onAction={openAction}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </main>

      {dialog?.kind === "new-folder" && (
        <NameModal
          title="New folder"
          label="Folder name"
          submitLabel="Create folder"
          onSubmit={handleNewFolder}
          onClose={closeDialog}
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
          onClose={closeDialog}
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
          onClose={closeDialog}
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
  onAction,
}: {
  canEdit: boolean;
  item: RepositoryItem;
  onOpenFolder: (id: string) => void;
  onAction: (
    kind: "rename" | "delete",
    item: RepositoryItem,
    trigger: HTMLElement,
  ) => void;
}) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  function choose(kind: "rename" | "delete", trigger: HTMLElement | null) {
    if (trigger) onAction(kind, item, trigger);
  }
  const { Icon, className, filled } = iconFor(item.type);
  const nameContent = (
    <>
      <Icon
        fill={filled ? "currentColor" : "none"}
        fillOpacity={0.2}
        className={`size-[20px] shrink-0 ${className}`}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-foreground group-hover:text-primary">
          {item.name}
        </span>
        <span className="text-xs text-muted-foreground sm:hidden">
          {item.type === "Folder"
            ? "Folder"
            : `v${item.version ?? 1} · ${formatSize(item.sizeBytes)}`}{" "}
          · {item.updatedAt}
        </span>
      </span>
    </>
  );
  const nameClass =
    "group flex min-w-0 items-center gap-3 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const cells = (
    <>
      <TableCell className="w-full max-w-0 px-4 py-3.5 whitespace-normal sm:w-auto sm:max-w-none">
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
      </TableCell>
      <TableCell className="hidden px-4 py-3.5 text-xs text-muted-foreground sm:table-cell">
        {item.type === "Folder" ? "Folder" : item.type}
      </TableCell>
      <TableCell className="hidden px-4 py-3.5 text-sm text-muted-foreground tabular-nums lg:table-cell">
        {formatSize(item.sizeBytes)}
      </TableCell>
      <TableCell className="hidden px-4 py-3.5 sm:table-cell">
        {item.version === undefined ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <VersionBadge version={item.version} />
        )}
      </TableCell>
      <TableCell className="hidden px-4 py-3.5 text-sm text-muted-foreground lg:table-cell">
        {item.updatedBy}
      </TableCell>
      <TableCell className="hidden px-4 py-3.5 text-sm text-muted-foreground tabular-nums sm:table-cell md:hidden lg:table-cell">
        {item.updatedAt}
      </TableCell>
      <TableCell className="px-2 py-3.5 text-right sm:px-4">
        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  ref={buttonRef}
                  variant="ghost"
                  size="icon"
                  aria-label={`More actions for ${item.name}`}
                />
              }
            >
              <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              aria-label={`Actions for ${item.name}`}
            >
              <DropdownMenuItem
                onClick={() => choose("rename", buttonRef.current)}
              >
                <PencilIcon /> Rename
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => choose("delete", buttonRef.current)}
              >
                <Trash2Icon /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </TableCell>
    </>
  );

  if (!canEdit) return <TableRow>{cells}</TableRow>;
  return (
    <ContextMenu>
      <ContextMenuTrigger render={<TableRow ref={rowRef} tabIndex={-1} />}>
        {cells}
      </ContextMenuTrigger>
      <ContextMenuContent aria-label={`Actions for ${item.name}`}>
        <ContextMenuItem onClick={() => choose("rename", rowRef.current)}>
          <PencilIcon /> Rename
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          onClick={() => choose("delete", rowRef.current)}
        >
          <Trash2Icon /> Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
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
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>
          <h2>{title}</h2>
        </EmptyTitle>
        <EmptyDescription>{message}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
