import {
  type Column,
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type Row,
  type SortingFn,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { cn } from "cn";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  EllipsisIcon,
  FileTextIcon,
  FileTypeIcon,
  FolderIcon,
  type LucideIcon,
  PencilIcon,
  PresentationIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatSize,
  type ItemType,
  type RepositoryItem,
} from "../data/workshop";
import VersionBadge from "./VersionBadge";

export type ItemAction = "rename" | "delete";

type Props = {
  items: RepositoryItem[];
  canEdit: boolean;
  onOpenFolder: (id: string) => void;
  onAction: (
    kind: ItemAction,
    item: RepositoryItem,
    trigger: HTMLElement,
  ) => void;
};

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

/** Folders stay above files whichever way the names are sorted. */
const folderFirst: SortingFn<RepositoryItem> = (a, b) => {
  const aFolder = a.original.type === "Folder";
  const bFolder = b.original.type === "Folder";
  if (aFolder !== bFolder) return aFolder ? -1 : 1;
  return a.original.name.localeCompare(b.original.name);
};

// Columns hidden on small screens, matching the details shown under the name.
const columnClass: Record<string, string> = {
  name: "w-full max-w-0 whitespace-normal sm:w-auto sm:max-w-none",
  type: "hidden sm:table-cell",
  size: "hidden lg:table-cell",
  version: "hidden sm:table-cell",
  updatedBy: "hidden lg:table-cell",
  updatedAt: "hidden sm:table-cell md:hidden lg:table-cell",
  actions: "w-0",
};

function SortableHeader({
  column,
  title,
}: {
  column: Column<RepositoryItem>;
  title: string;
}) {
  const sorted = column.getIsSorted();
  const Icon =
    sorted === "asc"
      ? ArrowUpIcon
      : sorted === "desc"
        ? ArrowDownIcon
        : ArrowUpDownIcon;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2.5"
      onClick={column.getToggleSortingHandler()}
    >
      {title}
      <Icon aria-hidden="true" className={cn(!sorted && "opacity-50")} />
    </Button>
  );
}

function buildColumns({
  canEdit,
  onOpenFolder,
  onAction,
}: Omit<Props, "items">): ColumnDef<RepositoryItem>[] {
  return [
    {
      id: "name",
      accessorKey: "name",
      sortingFn: folderFirst,
      header: ({ column }) => <SortableHeader column={column} title="Name" />,
      cell: ({ row }) => (
        <NameCell item={row.original} onOpenFolder={onOpenFolder} />
      ),
    },
    {
      id: "type",
      accessorKey: "type",
      header: ({ column }) => <SortableHeader column={column} title="Type" />,
      cell: ({ row }) => row.original.type,
    },
    {
      id: "size",
      accessorFn: (item) => item.sizeBytes ?? -1,
      header: ({ column }) => <SortableHeader column={column} title="Size" />,
      cell: ({ row }) => formatSize(row.original.sizeBytes),
    },
    {
      id: "version",
      accessorFn: (item) => item.version ?? -1,
      header: ({ column }) => (
        <SortableHeader column={column} title="Version" />
      ),
      cell: ({ row }) =>
        row.original.version === undefined ? (
          "—"
        ) : (
          <VersionBadge version={row.original.version} />
        ),
    },
    {
      id: "updatedBy",
      accessorKey: "updatedBy",
      header: ({ column }) => (
        <SortableHeader column={column} title="Updated by" />
      ),
      cell: ({ row }) => row.original.updatedBy,
    },
    {
      // The mock dates are display strings, so this column does not sort.
      id: "updatedAt",
      accessorKey: "updatedAt",
      enableSorting: false,
      header: "Last updated",
      cell: ({ row }) => row.original.updatedAt,
    },
    {
      id: "actions",
      enableSorting: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) =>
        canEdit && <ActionsMenu item={row.original} onAction={onAction} />,
    },
  ];
}

/** shadcn/ui data table of the files and folders in one folder. */
export default function RepositoryItemsTable(props: Props) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: "name", desc: false },
  ]);
  const table = useReactTable({
    data: props.items,
    columns: buildColumns(props),
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (item) => item.id,
  });

  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted();
                return (
                  <TableHead
                    key={header.id}
                    scope="col"
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={columnClass[header.column.id]}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <ItemRow
              key={row.id}
              row={row}
              canEdit={props.canEdit}
              onAction={props.onAction}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function ItemRow({
  row,
  canEdit,
  onAction,
}: {
  row: Row<RepositoryItem>;
  canEdit: boolean;
  onAction: Props["onAction"];
}) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  const item = row.original;
  const cells = row.getVisibleCells().map((cell) => (
    <TableCell key={cell.id} className={columnClass[cell.column.id]}>
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </TableCell>
  ));

  if (!canEdit) return <TableRow>{cells}</TableRow>;

  function choose(kind: ItemAction) {
    if (rowRef.current) onAction(kind, item, rowRef.current);
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger render={<TableRow ref={rowRef} tabIndex={-1} />}>
        {cells}
      </ContextMenuTrigger>
      <ContextMenuContent aria-label={`Actions for ${item.name}`}>
        <ContextMenuItem onClick={() => choose("rename")}>
          <PencilIcon /> Rename
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onClick={() => choose("delete")}>
          <Trash2Icon /> Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function NameCell({
  item,
  onOpenFolder,
}: {
  item: RepositoryItem;
  onOpenFolder: (id: string) => void;
}) {
  const { Icon, className, filled } = iconFor(item.type);
  const content = (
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

  if (item.type === "Folder")
    return (
      <button
        type="button"
        onClick={() => onOpenFolder(item.id)}
        className={nameClass}
      >
        {content}
      </button>
    );
  return (
    <Link
      to={`/repositories/${item.repo ?? "workshop"}/files/${item.id}`}
      className={nameClass}
    >
      {content}
    </Link>
  );
}

function ActionsMenu({
  item,
  onAction,
}: {
  item: RepositoryItem;
  onAction: Props["onAction"];
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  function choose(kind: ItemAction) {
    if (buttonRef.current) onAction(kind, item, buttonRef.current);
  }
  return (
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
      <DropdownMenuContent align="end" aria-label={`Actions for ${item.name}`}>
        <DropdownMenuItem onClick={() => choose("rename")}>
          <PencilIcon /> Rename
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => choose("delete")}
        >
          <Trash2Icon /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
