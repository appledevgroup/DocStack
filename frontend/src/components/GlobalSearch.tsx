import {
  BookMarkedIcon,
  FileTextIcon,
  FileTypeIcon,
  type LucideIcon,
  SearchIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { useRepositories } from "../data/RepositoriesContext";
import { useWorkshopItems } from "../data/WorkshopItemsContext";
import VersionBadge from "./VersionBadge";

type Result = {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Documents only. */
  repository?: string;
  version?: number;
};

type ResultGroup = { label: string; items: Result[] };

function matches(result: Result, query: string) {
  const term = query.trim().toLowerCase();
  return (
    result.label.toLowerCase().includes(term) ||
    (result.repository ?? "").toLowerCase().includes(term)
  );
}

export default function GlobalSearch({
  workspaceName,
}: {
  workspaceName: string;
}) {
  const { files } = useWorkshopItems();
  const { repositories } = useRepositories();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Line the results up with the whole search box, not just the text input inside it.
  // On mobile that box is narrow, so the anchor spans the header instead.
  const anchorRef = useComboboxAnchor();

  // Combobox leaves link items to the link, so it does not close itself after one.
  function close() {
    setOpen(false);
    setQuery("");
  }

  const groups: ResultGroup[] = [
    {
      label: "Documents",
      items: files.map((file) => {
        const slug = file.repo ?? "workshop";
        return {
          id: file.id,
          label: file.name,
          path: `/repositories/${slug}/files/${file.id}`,
          icon: file.name.endsWith(".pdf") ? FileTypeIcon : FileTextIcon,
          repository:
            repositories.find((repo) => repo.slug === slug)?.name ?? "",
          version: file.version ?? 1,
        };
      }),
    },
    {
      label: "Repositories",
      items: repositories.map((repo) => ({
        id: repo.slug,
        label: repo.name,
        path: repo.path,
        icon: BookMarkedIcon,
      })),
    },
  ].filter((group) => group.items.length > 0);

  return (
    // Results are links, so nothing stays selected: value is always null.
    <Combobox
      items={groups}
      value={null}
      filter={matches}
      open={open}
      onOpenChange={setOpen}
      inputValue={query}
      onInputValueChange={(value, { reason }) => {
        // Closing the list would reset the text to the selected value, which is always empty here.
        if (reason !== "input-clear") setQuery(value);
      }}
    >
      <div className="w-full md:relative">
        <div
          ref={anchorRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 inset-y-0 md:inset-x-0"
        />
        <ComboboxInput
          className="w-full"
          showTrigger={false}
          type="search"
          aria-label={`Search documents and repositories in ${workspaceName}`}
          placeholder="Search documents, repositories…"
        >
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
        </ComboboxInput>
      </div>
      <ComboboxContent anchor={anchorRef}>
        <ComboboxEmpty>No matching documents or repositories.</ComboboxEmpty>
        <ComboboxList>
          {(group: ResultGroup) => (
            <ComboboxGroup key={group.label} items={group.items}>
              <ComboboxLabel>{group.label}</ComboboxLabel>
              <ComboboxCollection>
                {(result: Result) => (
                  <ComboboxItem
                    key={result.id}
                    value={result}
                    render={<Link to={result.path} onClick={close} />}
                  >
                    <Item size="xs" className="p-0">
                      <ItemMedia variant="icon">
                        <result.icon />
                      </ItemMedia>
                      <ItemContent className="min-w-0 [overflow-wrap:anywhere]">
                        <ItemTitle>{result.label}</ItemTitle>
                        {result.repository && (
                          <ItemDescription>{result.repository}</ItemDescription>
                        )}
                      </ItemContent>
                      {result.version !== undefined && (
                        <ItemActions>
                          <VersionBadge version={result.version} />
                        </ItemActions>
                      )}
                    </Item>
                  </ComboboxItem>
                )}
              </ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
