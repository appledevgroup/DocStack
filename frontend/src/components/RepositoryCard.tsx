import { Link } from "react-router-dom";
import { FolderIcon } from "lucide-react";

type RepositoryCardProps = {
  name: string;
  fileCount: number;
  path?: string;
  /** Shows the taller card with a description and last update. */
  details?: { description: string; updatedAt: string };
};

// Muted green at rest; the card under the pointer (or keyboard focus) turns purple.
const cardColors =
  "border-primary-border/60 bg-primary-container/50 hover:border-secondary-border hover:bg-secondary-container focus-visible:border-secondary-border focus-visible:bg-secondary-container";
const iconColors =
  "text-primary/80 transition-colors duration-150 group-hover:text-secondary group-focus-visible:text-secondary";

export default function RepositoryCard({
  name,
  fileCount,
  path,
  details,
}: RepositoryCardProps) {
  const layout = details ? "flex-col justify-between p-5" : "items-center px-5 py-4";
  const base = `group flex h-full gap-4 rounded-2xl border transition-colors duration-150 ${layout} ${cardColors}`;
  const files = `${fileCount} ${fileCount === 1 ? "file" : "files"}`;

  const content = details ? (
    <>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <FolderIcon className={`size-[30px] ${iconColors}`} />
        <h2 className="max-w-full truncate font-body text-[18px] font-semibold leading-6 text-on-surface">
          {name}
        </h2>
        <p className="text-body text-on-surface-muted [overflow-wrap:anywhere]">
          {details.description}
        </p>
      </div>
      <span className="text-label-md tabular-nums text-on-surface-muted">
        {files} · Last updated {details.updatedAt}
      </span>
    </>
  ) : (
    <>
      <FolderIcon fill="currentColor" fillOpacity={0.2} className={`shrink-0 size-[28px] ${iconColors}`} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-body text-title text-on-surface">{name}</span>
        <span className="text-label-md text-on-surface-muted">{files}</span>
      </span>
    </>
  );

  return path ? (
    <Link
      to={path}
      className={`${base} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary`}
    >
      {content}
    </Link>
  ) : (
    <div className={base}>{content}</div>
  );
}
