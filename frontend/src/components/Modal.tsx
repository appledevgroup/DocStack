import { useId, useRef, useState } from "react";
import { Field, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "./ui/dialog";

type ModalProps = {
  title: string;
  submitLabel: string;
  danger?: boolean;
  onSubmit: () => void;
  onClose: () => void;
  children: React.ReactNode;
};

/** A small dialog with a title, some content, and Cancel and submit buttons. */
export default function Modal({
  title,
  submitLabel,
  danger = false,
  onSubmit,
  onClose,
  children,
}: ModalProps) {
  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => {
      if (!open) onClose();
    }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
    }}
    >
          <DialogHeader className="pr-8">
            <DialogTitle className="[overflow-wrap:anywhere]">{title}</DialogTitle>
          </DialogHeader>
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant={danger ? "destructive" : "default"}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type NameModalProps = {
  title: string;
  label: string;
  submitLabel: string;
  initialName?: string;
  /** Select only the part before the extension, so typing keeps the extension. */
  keepExtension?: boolean;
  /** Receives the trimmed name, which is never empty. */
  onSubmit: (name: string) => void;
  onClose: () => void;
};

/** Asks for a name and rejects an empty one. */
export function NameModal({
  title,
  label,
  submitLabel,
  initialName = "",
  keepExtension = false,
  onSubmit,
  onClose,
}: NameModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");

  const selectedOnce = useRef(false);

  function handleSubmit() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a name.");
      inputRef.current?.focus();
      return;
    }
    onSubmit(trimmed);
  }

  return (
    <Modal title={title} submitLabel={submitLabel} onSubmit={handleSubmit} onClose={onClose}>
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={inputId}>
          {label}
        </FieldLabel>
        <Input
          ref={inputRef}
          onFocus={(event) => {
            if (selectedOnce.current) return;
            selectedOnce.current = true;
            const dot = keepExtension ? initialName.lastIndexOf(".") : -1;
            event.currentTarget.setSelectionRange(0, dot > 0 ? dot : initialName.length);
          }}
          id={inputId}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
          autoComplete="off"
          aria-invalid={error !== ""}
          aria-describedby={error ? errorId : undefined}
        />
        {error && <FieldError id={errorId}>{error}</FieldError>}
      </Field>
    </Modal>
  );
}
