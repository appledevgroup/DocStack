import {
  BookMarkedIcon,
  FileUpIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  type LucideIcon,
  SearchIcon,
  SearchXIcon,
} from "lucide-react";
import { Fragment, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { ConfirmModal, NameModal } from "../components/Modal";
import RepositoryItemsTable, {
  type ItemAction,
} from "../components/RepositoryItemsTable";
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
import { ToggleGroup, ToggleGroupItem } from "../components/ui/toggle-group";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import { useWorkspace } from "../data/WorkspaceContext";
import {
  type ItemType,
  idsWithContents,
  type RepositoryItem,
} from "../data/workshop";

// Uploads are simulated, and all changes are kept in memory. Download does
// nothing yet. All of them will call the files API once it is wired up.

type Filter = "all" | ItemType;

type DialogState =
  { kind: "new-folder" } | { kind: ItemAction; item: RepositoryItem } | null;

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
    .filter((item) => item.name.toLowerCase().includes(term));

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
    kind: ItemAction,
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
        className="flex w-full flex-1 flex-col gap-6 px-4 py-8 md:px-8"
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
          <RepositoryItemsTable
            items={visibleItems}
            canEdit={canEdit}
            onOpenFolder={openFolder}
            onAction={openAction}
          />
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
