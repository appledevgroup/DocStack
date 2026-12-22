
import { useEffect, useId, useRef, useState } from "react";
import type { DragEvent } from "react";
import Icon from "./Icon";
import { formatSize } from "../data/workshop";

type UploadModalProps = {
  locationLabel: string;
  onClose: () => void;
  onUpload: (file: File) => void;
};

type UploadPhase = "idle" | "uploading" | "success";

function getFileIcon(file: File) {
  if (file.type.startsWith("image/")) return "image";
  if (file.name.toLowerCase().endsWith(".pdf")) return "picture_as_pdf";
  if (file.name.toLowerCase().endsWith(".pptx")) return "slideshow";
  return "description";
}

export default function UploadModal({
  locationLabel,
  onClose,
  onUpload,
}: UploadModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);

  const titleId = useId();

  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const uploading = phase === "uploading";
  const completed = phase === "success";

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }

      if (dialog?.open) dialog.close();
    };
  }, []);

  function reset() {
    setFile(null);
    setProgress(0);
    setPhase("idle");
    setDragging(false);
    setError("");
  }

  function selectFile(selectedFile: File) {
    setFile(selectedFile);
    setPhase("idle");
    setProgress(0);
    setError("");
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);

    if (phase !== "idle") return;

    const droppedFiles = event.dataTransfer.files;

    if (droppedFiles.length !== 1) {
      reset();
      setError("Please select one file at a time.");
      return;
    }

    selectFile(droppedFiles[0]);
  }

  function handleClose() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    onClose();
  }

  function handleUpload() {
    if (uploading || completed) return;

    if (!file) {
      setError("Please select a file before uploading.");
      return;
    }

    const selectedFile = file;
    const startedAt = performance.now();
    const duration = 1000;

    setError("");
    setPhase("uploading");
    setProgress(0);

    timerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const nextProgress = Math.min(
        100,
        Math.round((elapsed / duration) * 100)
      );

      setProgress(nextProgress);

      if (nextProgress === 100) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }

        try {
          onUpload(selectedFile);
          setPhase("success");
        } catch {
          setPhase("idle");
          setProgress(0);
          setError("Unable to upload the file. Please try again.");
        }
      }
    }, 40);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-xl overflow-y-auto rounded-3xl border border-outline bg-surface p-0 font-body text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      {/* Header */}
      <div className="border-b border-outline-subtle bg-linear-to-br from-secondary-container/70 via-surface to-primary-container/40 px-5 py-6 sm:px-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-secondary-border bg-secondary-container">
              <Icon
                name="upload_file"
                className="text-[26px] text-secondary"
              />
            </div>

            <div>
              <h2 id={titleId} className="font-display text-[25px]">
                Upload a file
              </h2>
              <p className="mt-1 text-body text-on-surface-muted">
                Add a document to your repository.
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close upload dialog"
            onClick={handleClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-on-surface-muted transition-colors hover:bg-surface-elevated hover:text-on-surface focus-visible:ring-2 focus-visible:ring-secondary"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>
      </div>

      <div className="space-y-5 px-5 py-6 sm:px-7">
        {/* Destination */}
        <div className="flex items-center gap-3 rounded-xl border border-outline-subtle bg-canvas/50 px-4 py-3">
          <Icon
            name="folder_open"
            className="text-[22px] text-primary"
          />
          <div className="min-w-0">
            <p className="text-label-sm text-on-surface-muted">
              Upload destination
            </p>
            <p className="truncate text-label text-on-surface">
              {locationLabel}
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={(event) => {
            const selected = event.target.files?.[0];

            if (selected) selectFile(selected);

            event.target.value = "";
          }}
        />

        {/* Drop zone */}
        {!uploading && !completed && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`group flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-all motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary ${
              dragging
                ? "border-primary bg-primary-container"
                : "border-secondary-border bg-secondary-container/20 hover:border-secondary hover:bg-secondary-container/40"
            }`}
          >
            <div className="pointer-events-none flex h-16 w-16 items-center justify-center rounded-2xl border border-secondary-border bg-secondary-container transition-transform group-hover:-translate-y-1 motion-reduce:transform-none">
              <Icon
                name="cloud_upload"
                className="text-[34px] text-secondary"
              />
            </div>

            <div className="pointer-events-none">
              <p className="text-title">
                {dragging ? "Drop your file here" : "Drag and drop a file here"}
              </p>
              <p className="mt-1 text-body text-on-surface-muted">
                or{" "}
                <span className="font-semibold text-primary">
                  browse files
                </span>{" "}
                from your device
              </p>
              <p className="mt-2 text-label-md text-on-surface-muted">
                Only one file can be uploaded at a time.
              </p>
            </div>
          </button>
        )}

        {/* Selected file */}
        {file && (
          <div className="rounded-2xl border border-outline bg-surface-elevated p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary-container">
                <Icon
                  name={getFileIcon(file)}
                  className="text-[26px] text-secondary"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-label" title={file.name}>
                  {file.name}
                </p>
                <p className="mt-1 text-label-md text-on-surface-muted">
                  {formatSize(file.size)}
                </p>
              </div>

              {completed ? (
                <Icon
                  name="check_circle"
                  filled
                  className="text-[25px] text-primary"
                />
              ) : (
                !uploading && (
                  <button
                    type="button"
                    aria-label="Remove selected file"
                    onClick={reset}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-muted hover:bg-danger-container hover:text-danger focus-visible:ring-2 focus-visible:ring-secondary"
                  >
                    <Icon name="close" className="text-[20px]" />
                  </button>
                )
              )}
            </div>

            {uploading && (
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-label-md">
                  <span className="text-on-surface-muted">
                    Uploading...
                  </span>
                  <span className="font-mono text-primary">
                    {progress}%
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Simulated upload progress"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 overflow-hidden rounded-full bg-canvas"
                >
                  <div
                    className="h-full rounded-full bg-linear-to-r from-secondary to-primary transition-[width] duration-100 motion-reduce:transition-none"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Validation */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger-container p-3 text-body text-danger"
          >
            <Icon name="error" className="text-[20px]" />
            <span>{error}</span>
          </div>
        )}

        {/* Success */}
        {completed && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-primary-border bg-primary-container p-4 text-on-primary-container"
          >
            <Icon
              name="check_circle"
              className="text-[24px] text-primary"
            />
            <div>
              <p className="text-label">
                File uploaded successfully
              </p>
              <p className="mt-1 text-body">
                Your file has been added to the repository.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-subtle bg-canvas/30 px-5 py-4 sm:px-7">
        <button
          type="button"
          onClick={completed ? reset : handleClose}
          className="rounded-full border border-outline bg-surface px-5 py-2.5 text-label transition-colors hover:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-secondary"
        >
          {completed
            ? "Upload another"
            : uploading
              ? "Cancel upload"
              : "Cancel"}
        </button>

        <button
          type="button"
          disabled={uploading}
          onClick={completed ? handleClose : handleUpload}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label text-on-primary transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60"
        >
          <Icon
            name={completed ? "check" : "upload_file"}
            className="text-[20px]"
          />
          {completed ? "Done" : uploading ? "Uploading..." : "Upload file"}
        </button>
      </div>
    </dialog>
  );
}
