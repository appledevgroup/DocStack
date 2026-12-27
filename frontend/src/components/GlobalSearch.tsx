import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import VersionBadge from "./VersionBadge";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";

const resultClass =
  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-body text-on-surface";
const resultLinkClass = `${resultClass} hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary`;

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
      <Icon
        name="search"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-muted"
      />
      <input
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
        className="w-full rounded-full border border-outline bg-surface-elevated py-2 pl-10 pr-4 text-body text-on-surface placeholder:text-on-surface-muted/70 focus:border-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
      />

      {open && (
        <div
          id={resultsId}
          className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-2xl border border-outline bg-surface p-2 shadow-lg"
        >
          {!hasResults ? (
            <div className="p-4 text-center">
              <p className="text-body text-on-surface-muted">
                No matching documents or repositories.
              </p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-2 rounded text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {matchingDocuments.length > 0 && (
                <SearchGroup label="Documents">
                  {matchingDocuments.map((doc) => {
                    const content = (
                      <>
                        <Icon
                          name={doc.name.endsWith(".pdf") ? "picture_as_pdf" : "description"}
                          className="shrink-0 text-[18px]"
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate">{doc.name}</span>
                          <span className="text-label-sm text-on-surface-muted">
                            {doc.repository}
                          </span>
                        </span>
                        <VersionBadge version={doc.version} />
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
                <div className="my-1.5 border-t border-outline" />
              )}

              {matchingRepositories.length > 0 && (
                <SearchGroup label="Repositories">
                  {matchingRepositories.map((repo) => {
                    const content = (
                      <>
                        <Icon name="folder" className="shrink-0 text-[18px] text-primary" />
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
      <p className="px-3 py-1.5 text-label-sm uppercase tracking-wider text-on-surface-muted">
        {label}
      </p>
      {children}
    </div>
  );
}