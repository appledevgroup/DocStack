import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileTextIcon, FileTypeIcon, FolderIcon, SearchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";

export default function GlobalSearch({ workspaceName }: { workspaceName: string }) {
  const { files } = useWorkshopItems();
  const { repositories } = useRepositories();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const resultsId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const term = query.trim().toLowerCase();
  const matchingDocuments = files.map((file) => {
    const repo = repositories.find((r) => r.slug === (file.repo ?? "workshop"));
    return { id: file.id, name: file.name, repository: repo?.name ?? "", version: file.version ?? 1, path: `/repositories/${file.repo ?? "workshop"}/files/${file.id}` };
  }).filter(
    (doc) =>
      doc.name.toLowerCase().includes(term)
      || doc.repository.toLowerCase().includes(term)
  );
  const matchingRepositories = repositories.filter((repo) =>
    repo.name.toLowerCase().includes(term)
  );
  const hasResults = matchingDocuments.length > 0 || matchingRepositories.length > 0;

  return (
    // Not positioned on mobile, so the results panel spans the header instead of
    // the narrow search box.
    <div ref={wrapperRef} className="w-full md:relative">
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            // First Escape closes the results; a search input would otherwise
            // clear itself, fire onChange and reopen them.
            if (event.key === "Escape" && open) {
              event.preventDefault();
              setOpen(false);
            }
          }}
          aria-label={`Search documents and repositories in ${workspaceName}`}
          aria-controls={open ? resultsId : undefined}
          placeholder="Search documents, repositories…"
          autoComplete="off"
        />
      </InputGroup>

      {open && (
        <div
          id={resultsId}
          className="absolute inset-x-4 top-full z-50 mt-2 md:inset-x-0 rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
          {/* A flex column, so the scrolling viewport shrinks to fit max-h. */}
          <ScrollArea className="flex max-h-96 flex-col">
            <div className="p-2">
              {!hasResults ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyDescription>No matching documents or repositories.</EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button variant="link" onClick={() => setQuery("")}>
                      Clear search
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <>
                  {matchingDocuments.length > 0 && (
                    <SearchGroup label="Documents">
                      {matchingDocuments.map((doc) => (
                        <Item key={doc.id} size="xs" render={<Link to={doc.path} onClick={() => setOpen(false)} />}>
                          <ItemMedia variant="icon">
                            {doc.name.endsWith(".pdf") ? <FileTypeIcon /> : <FileTextIcon />}
                          </ItemMedia>
                          <ItemContent className="min-w-0">
                            <ItemTitle className="block max-w-full truncate">{doc.name}</ItemTitle>
                            <ItemDescription>{doc.repository}</ItemDescription>
                          </ItemContent>
                          <ItemActions>
                            <Badge variant="outline">v{doc.version}</Badge>
                          </ItemActions>
                        </Item>
                      ))}
                    </SearchGroup>
                  )}
    
                  {matchingDocuments.length > 0 && matchingRepositories.length > 0 && (
                    <Separator className="my-2" />
                  )}
    
                  {matchingRepositories.length > 0 && (
                    <SearchGroup label="Repositories">
                      {matchingRepositories.map((repo) => (
                        <Item
                          key={repo.name}
                          size="xs"
                          render={repo.path ? <Link to={repo.path} onClick={() => setOpen(false)} /> : undefined}
                        >
                          <ItemMedia variant="icon">
                            <FolderIcon className="text-primary" />
                          </ItemMedia>
                          <ItemContent className="min-w-0">
                            <ItemTitle className="block max-w-full truncate">{repo.name}</ItemTitle>
                          </ItemContent>
                        </Item>
                      ))}
                    </SearchGroup>
                  )}
                </>
              )}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}

function SearchGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}