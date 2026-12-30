import { BookMarkedIcon } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "./ui/item";

type Repository = {
  name: string;
  description: string;
  fileCount: number;
  updatedAt: string;
  path: string;
};

type Props = {
  repositories: Repository[];
  /** "expanded" adds the description and last update to the name and file count. */
  variant?: "expanded" | "collapsed";
};

/** Grid of repositories. Each is an Item rather than a Card, because the whole thing is one link. */
export default function RepositoryList({
  repositories,
  variant = "expanded",
}: Props) {
  return (
    <ul className="grid gap-4 lg:grid-cols-3">
      {repositories.map((repo) => (
        <li key={repo.path} className="min-w-0">
          <Item
            variant="outline"
            className="h-full items-start"
            render={<Link to={repo.path} />}
          >
            <ItemMedia>
              <BookMarkedIcon className="size-6" />
            </ItemMedia>
            <ItemContent className="min-w-0 [overflow-wrap:anywhere]">
              <ItemTitle>{repo.name}</ItemTitle>
              {variant === "expanded" && (
                <ItemDescription>{repo.description}</ItemDescription>
              )}
              <ItemDescription>
                {repo.fileCount} {repo.fileCount === 1 ? "file" : "files"}
                {variant === "expanded" && ` · Last updated ${repo.updatedAt}`}
              </ItemDescription>
            </ItemContent>
          </Item>
        </li>
      ))}
    </ul>
  );
}
