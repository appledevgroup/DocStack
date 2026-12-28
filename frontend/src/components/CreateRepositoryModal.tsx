import { useId, useLayoutEffect, useRef, useState } from "react";
import { CircleAlertIcon } from "lucide-react";
import Modal from "./Modal";

type CreateRepositoryModalProps = {
  workspaceName: string;
  existingNames: string[];
  /** Receives trimmed values. The name is never empty; the description can be. */
  onCreate: (name: string, description: string) => void;
  onClose: () => void;
};

const inputClass =
  "w-full rounded-xl border border-outline bg-surface-elevated px-4 py-2.5 text-body text-on-surface placeholder:text-on-surface-muted/70 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export default function CreateRepositoryModal({
  workspaceName,
  existingNames,
  onCreate,
  onClose,
}: CreateRepositoryModalProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const nameId = useId();
  const descriptionId = useId();
  const errorId = useId();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  useLayoutEffect(() => nameRef.current?.focus(), []);

  function handleSubmit() {
    const trimmed = name.trim();
    const taken = existingNames.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase()
    );

    if (!trimmed || taken) {
      setError(trimmed ? "A repository with this name already exists." : "Please enter a name.");
      nameRef.current?.focus();
      return;
    }

    onCreate(trimmed, description.trim());
  }

  return (
    <Modal
      title={`Create repository in ${workspaceName}`}
      submitLabel="Create repository"
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div className="flex flex-col gap-2">
        <label htmlFor={nameId} className="text-label-md text-on-surface-muted">
          Repository name
        </label>
        <input
          ref={nameRef}
          id={nameId}
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
          placeholder="e.g., Hackathon 2027"
          autoComplete="off"
          aria-invalid={error !== ""}
          aria-describedby={error ? errorId : undefined}
          className={inputClass}
        />
        {error && (
          <p id={errorId} role="alert" className="flex items-center gap-1.5 text-body text-danger">
            <CircleAlertIcon className="size-[18px]" />
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={descriptionId} className="text-label-md text-on-surface-muted">
          Short description
        </label>
        <input
          id={descriptionId}
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What documents live here?"
          autoComplete="off"
          className={inputClass}
        />
      </div>
    </Modal>
  );
}
