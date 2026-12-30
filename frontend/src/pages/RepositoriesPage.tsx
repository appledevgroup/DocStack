import { BookPlusIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CreateRepositoryModal from "../components/CreateRepositoryModal";
import RepositoryList from "../components/RepositoryList";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import { Button } from "../components/ui/button";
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
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/" />}>
                {current.name}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Repositories</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col">
            <h1 className="font-display text-2xl text-foreground">
              Repositories
            </h1>
            <p className="text-sm text-muted-foreground">
              All shared document repositories in {current.name}.
            </p>
          </div>
          {canEdit && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <BookPlusIcon />
              Create repository
            </Button>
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
