import { useState } from "react";
import { Link } from "react-router-dom";
import { currentWorkspace } from "../data/dashboard";
import AppLayout from "../components/AppLayout";
import Icon from "../components/Icon";
import VersionHistory, { versions } from "../components/VersionHistory";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import { formatSize, workshopRepository } from "../data/workshop";

const current = versions.find((entry) => entry.current) ?? versions[0];

export default function FilePage() {
  const { files } = useWorkshopItems();

  // This route belongs to the proposal even when its display name changes.
  const file = files.find((item) => item.id === "event-proposal");
  const [selected, setSelected] = useState(current.version);
  const preview = versions.find((entry) => entry.version === selected) ?? current;

  return (
    <AppLayout>
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <Link
          to={workshopRepository.path}
          className="inline-flex items-center gap-2 rounded-md text-label text-on-surface-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-secondary"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          Back to Workshop
        </Link>

        {!file ? (
          <section className="mt-6 rounded-2xl border border-outline bg-surface p-8 text-center">
            <h1 className="font-display text-headline">File unavailable</h1>
            <p className="mt-2 text-body text-on-surface-muted">
              This file is no longer in Workshop.
            </p>
          </section>
        ) : (
          <>
            <header className="mb-6 flex flex-wrap items-center justify-between gap-5 border-b border-outline pb-6 pt-5">
              <div className="min-w-0 text-body text-on-surface-muted">
                <div className="mb-2 flex flex-wrap items-center gap-3 text-on-surface">
                  <h1 className="flex min-w-0 items-center gap-2 font-display text-[26px] leading-tight [overflow-wrap:anywhere] sm:text-[30px]">
                    <Icon name="description" filled className="shrink-0 text-[26px]" />
                    <span className="min-w-0">{file.name}</span>
                  </h1>
                  <span className="rounded-full bg-secondary-container px-3 py-1 font-mono text-xs text-on-secondary-container">
                    v{current.version} · Current
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 [overflow-wrap:anywhere]">
                  <span>Location: {currentWorkspace.name} / {workshopRepository.name}</span>
                  <span>Type: {file.type}</span>
                  <span>Size: {formatSize(file.sizeBytes)}</span>
                </div>

                <p className="mt-1">
                  Updated: {file.updatedAt} by {file.updatedBy}
                </p>
              </div>

              <a
                download={file.name}
                href={`data:text/plain;charset=utf-8,${encodeURIComponent(current.content)}`}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-label text-on-primary hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Icon name="download" className="text-[18px]" />
                Download current version
              </a>
            </header>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(19rem,1fr)]">
              <section
                aria-labelledby="preview-title"
                className="min-w-0 overflow-hidden rounded-2xl border border-outline bg-surface"
              >
                <div className="flex flex-wrap items-center gap-3 border-b border-outline-subtle bg-linear-to-r from-secondary-container/35 to-surface px-4 py-4 sm:px-6">
                  <h2 id="preview-title" className="text-title">
                    Document Preview
                  </h2>

                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 rounded-full border border-secondary-border bg-secondary-container px-3 py-1 text-label-md text-on-secondary-container"
                  >
                    <Icon name="visibility" className="text-[16px]" />
                    Viewing v{preview.version}
                  </span>

                  <span className="ml-auto text-xs text-on-surface-muted">
                    UTF-8 Plain Text
                  </span>
                </div>

                <pre className="whitespace-pre-wrap px-4 py-6 font-mono text-sm leading-7 text-on-surface [overflow-wrap:anywhere] sm:p-6">{preview.content.split("\n").map((line, index, lines) => (
                  <span key={index} className="flex">
                    <span
                      aria-hidden="true"
                      className="mr-4 w-5 shrink-0 select-none text-right text-on-surface-muted"
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      {line}{index < lines.length - 1 ? "\n" : ""}
                    </span>
                  </span>
                ))}</pre>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-subtle px-4 py-3 text-label-md text-on-surface-muted sm:px-6">
                  <span>{preview.date}</span>

                  {preview.current ? (
                    <span className="inline-flex items-center gap-1.5 text-primary">
                      <Icon name="check_circle" className="text-[16px]" />
                      Current version
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelected(current.version)}
                      className="rounded-md py-1 text-label text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      View current version (v{current.version})
                    </button>
                  )}
                </div>
              </section>

              <VersionHistory
                selectedVersion={preview.version}
                onVersionSelect={setSelected}
              />
            </div>
          </>
        )}
      </main>
    </AppLayout>
  );
}