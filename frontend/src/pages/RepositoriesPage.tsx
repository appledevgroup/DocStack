import { BookPlusIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CreateRepositoryModal from "../components/CreateRepositoryModal";
import RepositoryList from "../components/RepositoryList";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkspace } from "../data/WorkspaceContext";

export default function RepositoriesPage() {
  const { current, canEdit } = useWorkspace();
  const { repositories, addRepository } = useRepositories();
  const [createOpen, setCreateOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  function handleCreate(name: string, description: string) {
    addRepository(name, description || "Shared team documents.");
    setAnnouncement(`Repository ${name} created.`);
    setCreateOpen(false);
  }

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-body text-on-surface-muted">
            <li>
              <Link
                to="/"
                className="rounded px-1 hover:text-on-surface focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
              >
                {current.name}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <span
                aria-current="page"
                className="px-1 font-medium text-on-surface"
              >
                Repositories
              </span>
            </li>
          </ol>
        </nav>

        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col">
            <h1 className="font-display text-[28px] leading-9 text-on-canvas">
              Repositories
            </h1>
            <p className="text-body text-on-surface-muted">
              All shared document repositories in {current.name}.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-label text-on-primary transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas focus-visible:outline-none"
            >
              <BookPlusIcon className="size-[18px]" />
              Create repository
            </button>
          )}
        </div>

        <RepositoryList variant="expanded" repositories={repositories} />
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </main>

      {createOpen && (
        <CreateRepositoryModal
          workspaceName={current.name}
          existingNames={repositories.map((repo) => repo.name)}
          onCreate={handleCreate}
          onClose={() => setCreateOpen(false)}
        />
      )}
    </AppLayout>
  );
}
