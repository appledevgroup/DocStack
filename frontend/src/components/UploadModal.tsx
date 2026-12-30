import { mockAdapter } from "@uploadcn/core";
import {
  BookMarkedIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CloudUploadIcon,
  FileTextIcon,
  FileTypeIcon,
  FileUpIcon,
  FolderOpenIcon,
  ImageIcon,
  type LucideIcon,
  PresentationIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatSize } from "../data/workshop";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemMedia,
  ItemTitle,
} from "./ui/item";
import { Progress, ProgressLabel, ProgressValue } from "./ui/progress";
import {
  Upload,
  UploadDropzone,
  UploadDropzoneDescription,
  UploadDropzoneHeader,
  UploadDropzoneMedia,
  UploadDropzoneTitle,
} from "./ui/upload";

type UploadModalProps = {
  locationLabel: string;
  /** Whether the destination is a folder rather than the top of a repository. */
  inFolder: boolean;
  onClose: () => void;
  onUpload: (file: File) => void;
};

type UploadPhase = "idle" | "uploading" | "success";

// UploadCN handles selection only. The existing timer simulates the upload.
const adapter = mockAdapter();

function getFileIcon(file: File): LucideIcon {
  if (file.type.startsWith("image/")) return ImageIcon;
  if (file.name.toLowerCase().endsWith(".pdf")) return FileTypeIcon;
  if (file.name.toLowerCase().endsWith(".pptx")) return PresentationIcon;
  return FileTextIcon;
}

export default function UploadModal({
  locationLabel,
  inFolder,
  onClose,
  onUpload,
}: UploadModalProps) {
  const timerRef = useRef<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [pickerKey, setPickerKey] = useState(0);

  const uploading = phase === "uploading";
  const completed = phase === "success";
  const FileIcon = file ? getFileIcon(file) : FileTextIcon;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  function reset() {
    setPickerKey((key) => key + 1);
    setFile(null);
    setProgress(0);
    setPhase("idle");
    setError("");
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
        Math.round((elapsed / duration) * 100),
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
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Upload a file</DialogTitle>
          <DialogDescription>
            Add a document to your repository.
          </DialogDescription>
        </DialogHeader>

        <Item variant="muted">
          <ItemMedia variant="icon">
            {inFolder ? <FolderOpenIcon /> : <BookMarkedIcon />}
          </ItemMedia>
          <ItemContent className="min-w-0 [overflow-wrap:anywhere]">
            <ItemTitle>{locationLabel}</ItemTitle>
            <ItemDescription>Upload destination</ItemDescription>
          </ItemContent>
        </Item>

        {phase === "idle" && (
          <Upload
            key={pickerKey}
            adapter={adapter}
            autoUpload={false}
            multiple={false}
            onAdd={([item]) => {
              if (item) {
                setFile(item.file);
                setError("");
              }
            }}
            onReject={() =>
              setError("Unable to select this file. Please try another.")
            }
          >
            <UploadDropzone
              onDropCapture={(event) => {
                // Single-file mode would silently keep the first of several files.
                if (event.dataTransfer.files.length > 1) {
                  event.preventDefault();
                  event.stopPropagation();
                  reset();
                  setError("Please select one file at a time.");
                }
              }}
            >
              <UploadDropzoneHeader>
                <UploadDropzoneMedia variant="icon">
                  <CloudUploadIcon />
                </UploadDropzoneMedia>
                <UploadDropzoneTitle>
                  Drag and drop a file here
                </UploadDropzoneTitle>
                <UploadDropzoneDescription>
                  Or browse files on your device
                </UploadDropzoneDescription>
              </UploadDropzoneHeader>
            </UploadDropzone>
          </Upload>
        )}

        {file && (
          <Item variant="outline">
            <ItemMedia variant="icon">
              <FileIcon />
            </ItemMedia>
            <ItemContent
              className="min-w-0 [overflow-wrap:anywhere]"
              aria-live="polite"
            >
              <ItemTitle>{file.name}</ItemTitle>
              <ItemDescription>{formatSize(file.size)}</ItemDescription>
            </ItemContent>
            {phase === "idle" && (
              <ItemActions>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove selected file"
                  onClick={reset}
                >
                  <XIcon />
                </Button>
              </ItemActions>
            )}
            {uploading && (
              <ItemFooter>
                <Progress value={progress} className="w-full">
                  <ProgressLabel>Uploading…</ProgressLabel>
                  <ProgressValue />
                </Progress>
              </ItemFooter>
            )}
          </Item>
        )}

        {error && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        )}
        {completed && (
          <Alert role="status">
            <CircleCheckIcon aria-hidden="true" />
            <AlertTitle>File uploaded successfully</AlertTitle>
            <AlertDescription>
              Your file has been added to the repository.
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={completed ? reset : handleClose}>
            {completed
              ? "Upload another"
              : uploading
                ? "Cancel upload"
                : "Cancel"}
          </Button>
          <Button
            disabled={uploading}
            onClick={completed ? handleClose : handleUpload}
          >
            {completed ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <FileUpIcon data-icon="inline-start" />
            )}
            {completed ? "Done" : uploading ? "Uploading…" : "Upload file"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
