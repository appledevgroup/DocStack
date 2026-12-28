import { useId, useLayoutEffect, useRef, useState } from "react";
import { CircleAlertIcon } from "lucide-react";

const buttonBase =
  "inline-flex items-center justify-center rounded-full px-5 py-2.5 text-label focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface";
const cancelButton = `${buttonBase} border border-outline bg-surface text-on-surface transition-colors hover:bg-surface-elevated focus-visible:ring-secondary`;
const submitButton = `${buttonBase} bg-primary text-on-primary transition-opacity hover:opacity-90 focus-visible:ring-primary`;
const dangerButton = `${buttonBase} bg-danger text-surface transition-opacity hover:opacity-90 focus-visible:ring-danger`;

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect closes the dialog before it leaves the page, which lets the
  // browser return focus to the button that opened it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-md overflow-y-auto rounded-3xl border border-outline bg-surface p-0 font-body text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="flex flex-col gap-4 px-5 py-6 sm:px-7">
          <h2 id={titleId} className="font-display text-headline">
            {title}
          </h2>
          {children}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-subtle bg-canvas/30 px-5 py-4 sm:px-7">
          <button type="button" onClick={onClose} className={cancelButton}>
            Cancel
          </button>
          <button type="submit" className={danger ? dangerButton : submitButton}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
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

  useLayoutEffect(() => {
    const dot = keepExtension ? initialName.lastIndexOf(".") : -1;
    inputRef.current?.focus();
    inputRef.current?.setSelectionRange(0, dot > 0 ? dot : initialName.length);
    // Only the name the dialog opened with matters.
  }, []);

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
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-label-md text-on-surface-muted">
          {label}
        </label>
        <input
          ref={inputRef}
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
          className="w-full rounded-xl border border-outline bg-surface-elevated px-4 py-2.5 text-body text-on-surface focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        {error && (
          <p id={errorId} role="alert" className="flex items-center gap-1.5 text-body text-danger">
            <CircleAlertIcon className="size-[18px]" />
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
