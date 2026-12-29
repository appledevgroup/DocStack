import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileTextIcon, FileTypeIcon, FolderIcon, SearchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";

const resultClass =
  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm";
const resultLinkClass = `${resultClass} outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50`;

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
    <div ref={wrapperRef} className="relative w-full">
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
          className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-lg bg-popover p-2 text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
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
                  {matchingDocuments.map((doc) => {
                    const content = (
                      <>
                        {doc.name.endsWith(".pdf") ? <FileTypeIcon className="shrink-0 size-4" /> : <FileTextIcon className="shrink-0 size-4" />}
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate">{doc.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {doc.repository}
                          </span>
                        </span>
                        <Badge variant="outline">v{doc.version}</Badge>
                      </>
                    );

                    return doc.path ? (
                      <Link
                        key={doc.id}
                        to={doc.path}
                        onClick={() => setOpen(false)}
                        className={resultLinkClass}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div key={doc.id} className={resultClass}>
                        {content}
                      </div>
                    );
                  })}
                </SearchGroup>
              )}

              {matchingDocuments.length > 0 && matchingRepositories.length > 0 && (
                <Separator className="my-1.5" />
              )}

              {matchingRepositories.length > 0 && (
                <SearchGroup label="Repositories">
                  {matchingRepositories.map((repo) => {
                    const content = (
                      <>
                        <FolderIcon className="shrink-0 size-4 text-primary" />
                        <span className="truncate">{repo.name}</span>
                      </>
                    );

                    return repo.path ? (
                      <Link
                        key={repo.name}
                        to={repo.path}
                        onClick={() => setOpen(false)}
                        className={resultLinkClass}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div key={repo.name} className={resultClass}>
                        {content}
                      </div>
                    );
                  })}
                </SearchGroup>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SearchGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {label}
      </p>
      {children}
    </div>
  );
}