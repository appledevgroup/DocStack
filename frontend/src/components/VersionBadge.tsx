import { Badge } from "./ui/badge";

export default function VersionBadge({ version }: { version: number }) {
  return (
    <Badge
      variant="secondary"
      className="shrink-0 rounded-full border-secondary-border bg-secondary-container font-mono text-mono-sm text-on-secondary-container"
    >
      v{version}
    </Badge>
  );
}
