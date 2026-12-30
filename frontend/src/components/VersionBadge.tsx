import { Badge } from "./ui/badge";

export default function VersionBadge({ version }: { version: number }) {
  return (
    <Badge variant="outline">v{version}</Badge>
  );
}
