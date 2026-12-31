import { useId, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CompareView from "../components/CompareView";
import Modal from "../components/Modal";
import { Alert, AlertDescription } from "../components/ui/alert";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from "../components/ui/code-block";
import { Field, FieldDescription, FieldLabel } from "../components/ui/field";
import { Textarea } from "../components/ui/textarea";
import VersionHistory from "../components/VersionHistory";
import {
  MAX_NOTE_LENGTH,
  useWorkshopItems,
  type Version,
} from "../data/WorkshopItemsContext";
import { useWorkspace } from "../data/WorkspaceContext";
import { formatSize } from "../data/workshop";

function ChangeNoteModal({
  fileName,
  onSubmit,
  onClose,
}: {
  fileName: string;
  onSubmit: (note: string) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [note, setNote] = useState("");

  return (
    <Modal
      title="Upload new version"
      submitLabel="Upload"
      onSubmit={() => onSubmit(note)}
      onClose={onClose}
    >
      <p className="text-sm [overflow-wrap:anywhere]">{fileName}</p>
      <Field>
        <FieldLabel htmlFor={id}>Change note (optional)</FieldLabel>
        <Textarea
          id={id}
          value={note}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What changed in this version?"
          className="max-h-48 [overflow-wrap:anywhere]"
        />
        <FieldDescription>
          {note.length}/{MAX_NOTE_LENGTH} characters
        </FieldDescription>
      </Field>
    </Modal>
  );
}

export default function FilePage() {
  const { fileId } = useParams();
  // Keyed so that selections and a pending upload never carry over to another file.
  return <FileDetails key={fileId} />;
}

function FileDetails() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { fileId, repoId = "workshop" } = useParams();
  const { files, historyOf, addVersion, restoreVersion } = useWorkshopItems();
  const { canEdit } = useWorkspace();
  const [chosen, setChosen] = useState<number | null>(null);
  // null means not comparing; otherwise the picked version numbers.
  const [compared, setCompared] = useState<number[] | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [error, setError] = useState("");

  const file = files.find((item) => item.id === fileId);
  const history = file ? historyOf(file) : [];
  const current = history[0];
  const selected = history.find((v) => v.version === chosen) ?? current;
  const [from, to] = history
    .filter((v) => compared?.includes(v.version))
    .sort((a, b) => a.version - b.version);

  function download(entry: Version) {
    if (!file) return;
    const blob =
      entry.blob ?? new Blob([entry.content ?? ""], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function pick(version: number) {
    if (!compared) {
      setChosen(version);
    } else if (compared.includes(version)) {
      setCompared(compared.filter((v) => v !== version));
    } else {
      // A third pick replaces the one picked first.
      setCompared([...compared, version].slice(-2));
    }
  }

  function chooseFile(input: HTMLInputElement) {
    const next = input.files?.[0];
    input.value = "";
    if (!next || !file) return;
    const extension = (name: string) => name.split(".").pop()?.toLowerCase();
    if (extension(next.name) !== extension(file.name)) {
      setError(`Choose a .${extension(file.name)} file to add a new version.`);
      return;
    }
    setError("");
    setPending(next);
  }

  async function upload(note: string) {
    const next = pending;
    setPending(null);
    if (!next || !file) return;
    try {
      await addVersion(file.id, next, note);
      setChosen(null);
      setCompared(null);
    } catch {
      setError("Could not read that file. Try again.");
    }
  }

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-6xl min-w-0 flex-1 flex-col gap-5 px-4 py-8 sm:px-8">
        <Link
          to={`/repositories/${repoId}`}
          className="text-sm text-muted-foreground hover:text-primary"
        >
          Back to repository
        </Link>
        {!file ? (
          <p>This file is not available in this workspace.</p>
        ) : (
          <>
            <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
              <div className="min-w-0">
                <h1 className="font-display text-2xl [overflow-wrap:anywhere]">
                  {file.name}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {file.type}, {formatSize(file.sizeBytes)}, v{current.version}.
                  Updated {file.updatedAt} by {file.updatedBy}.
                </p>
              </div>
              {canEdit && (
                <>
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Upload new version
                  </Button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => chooseFile(e.currentTarget)}
                  />
                </>
              )}
            </header>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(18rem,1fr)]">
              <Card
                role="region"
                aria-label={compared ? "Comparison" : "Preview"}
                className="min-w-0 gap-0 py-0"
              >
                <CardHeader className="flex flex-wrap items-center gap-2 border-b pt-(--card-spacing)">
                  <CardTitle role="heading" aria-level={2} className="mr-auto">
                    {!compared
                      ? `Version ${selected.version}`
                      : from && to
                        ? `Comparing v${from.version} and v${to.version}`
                        : "Compare versions"}
                  </CardTitle>
                  {!compared && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        !selected.blob && selected.content === undefined
                      }
                      onClick={() => download(selected)}
                    >
                      Download
                    </Button>
                  )}
                  {!compared && canEdit && selected !== current && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        restoreVersion(file.id, selected.version);
                        setChosen(null);
                      }}
                    >
                      Restore as new version
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="px-0">
                  {compared ? (
                    from && to ? (
                      <CompareView from={from} to={to} onDownload={download} />
                    ) : (
                      <p className="p-5 text-sm text-muted-foreground">
                        Select two versions from the version history.
                      </p>
                    )
                  ) : selected.content !== undefined ? (
                    <div className="p-5">
                      <CodeBlock>
                        <CodeBlockActions>
                          <CodeBlockCopyButton value={selected.content} />
                        </CodeBlockActions>
                        <CodeBlockContent lineNumbers>
                          {selected.content}
                        </CodeBlockContent>
                      </CodeBlock>
                    </div>
                  ) : (
                    <p className="p-5 text-sm text-muted-foreground">
                      No preview for this file.{" "}
                      {selected.blob
                        ? "Download it to read it."
                        : "This sample file has no contents to download."}
                    </p>
                  )}
                </CardContent>
              </Card>
              <VersionHistory
                versions={history}
                selected={compared ?? [selected.version]}
                comparing={compared !== null}
                onVersionSelect={pick}
                onCompareToggle={() =>
                  setCompared(compared ? null : [selected.version])
                }
              />
            </div>
            {pending && (
              <ChangeNoteModal
                fileName={pending.name}
                onSubmit={upload}
                onClose={() => setPending(null)}
              />
            )}
          </>
        )}
      </main>
    </AppLayout>
  );
}
