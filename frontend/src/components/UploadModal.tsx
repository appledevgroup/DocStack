import { mockAdapter } from "@uploadcn/core";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";
import { Progress, ProgressLabel, ProgressValue } from "./ui/progress";
import {
  Upload, UploadDropzone, UploadDropzoneDescription, UploadDropzoneTitle,
} from "./ui/upload";
import {
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CloudUploadIcon,
  FileTextIcon,
  FileTypeIcon,
  FileUpIcon,
  FolderOpenIcon,
  ImageIcon,
  PresentationIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { formatSize } from "../data/workshop";

type UploadModalProps = {
  locationLabel: string;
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
    <Dialog open disablePointerDismissal onOpenChange={(open) => {
      if (!open) handleClose();
    }}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>Upload a file</DialogTitle>
          <DialogDescription>Add a document to your repository.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
          <FolderOpenIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Upload destination</p>
            <p className="font-medium [overflow-wrap:anywhere]">{locationLabel}</p>
          </div>
        </div>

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
            onReject={() => setError("Unable to select this file. Please try another.")}
          >
            <UploadDropzone
              className="border-primary/40 bg-primary/5 hover:bg-primary/10"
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
              <CloudUploadIcon className="size-9 text-primary" aria-hidden="true" />
              <UploadDropzoneTitle>Drag and drop a file here</UploadDropzoneTitle>
              <UploadDropzoneDescription>
                Or <span className="font-medium text-primary">browse files</span> on your device
              </UploadDropzoneDescription>
            </UploadDropzone>
          </Upload>
        )}

        {file && (
          <Card size="sm" className="px-3">
            <div className="flex items-center gap-3">
              <FileIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1" aria-live="polite">
                <p className="font-medium [overflow-wrap:anywhere]">{file.name}</p>
                <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
              </div>
              {phase === "idle" && (
                <Button variant="ghost" size="icon" aria-label="Remove selected file" onClick={reset}>
                  <XIcon />
                </Button>
              )}
            </div>
            {uploading && (
              <Progress value={progress}>
                <ProgressLabel>Uploading…</ProgressLabel>
                <ProgressValue />
              </Progress>
            )}
          </Card>
        )}

        {error && (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertTitle>{error}</AlertTitle>
          </Alert>
        )}
        {completed && (
          <Alert role="status" className="border-primary/30 bg-primary/5 text-primary">
            <CircleCheckIcon aria-hidden="true" />
            <AlertTitle>File uploaded successfully</AlertTitle>
            <AlertDescription>Your file has been added to the repository.</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={completed ? reset : handleClose}>
            {completed ? "Upload another" : uploading ? "Cancel upload" : "Cancel"}
          </Button>
          <Button disabled={uploading} onClick={completed ? handleClose : handleUpload}>
            {completed ? <CheckIcon /> : <FileUpIcon />}
            {completed ? "Done" : uploading ? "Uploading…" : "Upload file"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
