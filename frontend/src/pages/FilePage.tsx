import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CompareView from "../components/CompareView";
import { Button } from "../components/ui/button";
import VersionHistory from "../components/VersionHistory";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import { useWorkspace } from "../data/WorkspaceContext";
import { formatSize } from "../data/workshop";

const button =
  "rounded-full border border-outline px-4 py-2 text-label hover:bg-surface-elevated disabled:opacity-50";

export default function FilePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { fileId, repoId = "workshop" } = useParams();
  const { files, historyOf, addVersion, restoreVersion } = useWorkshopItems();
  const { canEdit } = useWorkspace();
  const [chosen, setChosen] = useState<number | null>(null);
  const [comparing, setComparing] = useState(false);
  const [error, setError] = useState("");

  const file = files.find((item) => item.id === fileId);
  const history = file ? historyOf(file) : [];
  const current = history[0];
  const selected = history.find((v) => v.version === chosen) ?? current;
  const comparable =
    selected !== current &&
    selected?.content !== undefined &&
    current?.content !== undefined;

  function download() {
    const blob =
      selected.blob ??
      new Blob([selected.content ?? ""], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file!.name;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function upload(input: HTMLInputElement) {
    const next = input.files?.[0];
    input.value = "";
    if (!next || !file) return;
    const extension = (name: string) => name.split(".").pop()?.toLowerCase();
    if (extension(next.name) !== extension(file.name)) {
      setError(`Choose a .${extension(file.name)} file to add a new version.`);
      return;
    }
    try {
      await addVersion(file.id, next);
      setError("");
      setChosen(null);
    } catch {
      setError("Could not read that file. Try again.");
    }
  }

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-5 px-4 py-8 sm:px-8">
        <Link
          to={`/repositories/${repoId}`}
          className="text-label text-on-surface-muted hover:text-primary"
        >
          Back to repository
        </Link>
        {!file ? (
          <p>This file is not available in this workspace.</p>
        ) : (
          <>
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-5">
              <div className="min-w-0">
                <h1 className="font-display text-[28px] [overflow-wrap:anywhere]">
                  {file.name}
                </h1>
                <p className="text-body text-on-surface-muted">
                  {file.type}, {formatSize(file.sizeBytes)}, v{current.version}.
                  Updated {file.updatedAt} by {file.updatedBy}.
                </p>
              </div>
              {canEdit && (
                <>
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-auto rounded-full px-5 py-2.5 text-label"
                  >
                    Upload new version
                  </Button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => upload(e.currentTarget)}
                  />
                </>
              )}
            </header>
            {error && (
              <p role="alert" className="text-body text-danger">
                {error}
              </p>
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
              <section
                aria-label="Preview"
                className="min-w-0 rounded-2xl border border-outline bg-surface"
              >
                <div className="flex flex-wrap items-center gap-2 border-b border-outline p-4">
                  <h2 className="mr-auto text-title">
                    Version {selected.version}
                  </h2>
                  <button
                    type="button"
                    className={button}
                    disabled={!selected.blob && selected.content === undefined}
                    onClick={download}
                  >
                    Download
                  </button>
                  {comparable && (
                    <button
                      type="button"
                      className={button}
                      aria-pressed={comparing}
                      onClick={() => setComparing(!comparing)}
                    >
                      {comparing ? "Close comparison" : "Compare with current"}
                    </button>
                  )}
                  {canEdit && selected !== current && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => {
                        restoreVersion(file.id, selected.version);
                        setChosen(null);
                        setComparing(false);
                      }}
                    >
                      Restore as new version
                    </button>
                  )}
                </div>
                {comparing && comparable ? (
                  <CompareView
                    from={{
                      version: selected.version,
                      content: selected.content!,
                    }}
                    to={{ version: current.version, content: current.content! }}
                  />
                ) : selected.content !== undefined ? (
                  <pre className="p-5 font-mono text-sm leading-7 [overflow-wrap:anywhere] whitespace-pre-wrap">
                    {selected.content}
                  </pre>
                ) : (
                  <p className="p-5 text-body text-on-surface-muted">
                    No preview or comparison for this file.{" "}
                    {selected.blob
                      ? "Download it to read it."
                      : "This sample file has no contents to download."}
                  </p>
                )}
              </section>
              <VersionHistory
                versions={history}
                selectedVersion={selected.version}
                onVersionSelect={setChosen}
              />
            </div>
          </>
        )}
      </main>
    </AppLayout>
  );
}
