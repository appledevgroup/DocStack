import { useId, useRef, useState } from "react";
import { Field, FieldError, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import Modal from "./Modal";

type CreateRepositoryModalProps = {
  workspaceName: string;
  existingNames: string[];
  /** Receives trimmed values. The name is never empty; the description can be. */
  onCreate: (name: string, description: string) => void;
  onClose: () => void;
};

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
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={nameId}>
          Repository name
        </FieldLabel>
        <Input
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
        />
        {error && <FieldError id={errorId}>{error}</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor={descriptionId}>
          Short description
        </FieldLabel>
        <Input
          id={descriptionId}
          type="text"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="What documents live here?"
          autoComplete="off"
        />
      </Field>
    </Modal>
  );
}
