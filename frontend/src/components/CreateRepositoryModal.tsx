import { useId, useRef, useState } from "react";
import { slugOf } from "../data/RepositoriesContext";
import Modal from "./Modal";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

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
    // Compare slugs, not names: "Meeting-Notes" would get the same URL as "Meeting Notes".
    const taken = existingNames.some(
      (existing) => slugOf(existing) === slugOf(trimmed),
    );

    if (!trimmed || taken) {
      setError(
        trimmed
          ? "A repository with this name or a very similar one already exists."
          : "Please enter a name.",
      );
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
      <FieldGroup>
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor={nameId}>Repository name</FieldLabel>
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
          <FieldLabel htmlFor={descriptionId}>Short description</FieldLabel>
          <Input
            id={descriptionId}
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What documents live here?"
            autoComplete="off"
          />
        </Field>
      </FieldGroup>
    </Modal>
  );
}
