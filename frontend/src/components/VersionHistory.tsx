import { CheckIcon } from "lucide-react";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "./ui/item";

export const versions = [
  {
    version: 2,
    current: true,
    uploader: "Adithya",
    date: "December 17, 2026",
    changeNote: "Updated event schedule and budget details.",
    content: `Event Proposal

      Event: Web Development Workshop
      Duration: 3 hours
      Expected participants: 50
      Budget: Rs. 5,000

      Updated schedule and budget approved.`,
  },
  {
    version: 1,
    current: false,
    uploader: "Adithya",
    date: "December 15, 2026",
    changeNote: "Initial event proposal uploaded.",
    content: `Event Proposal

      Event: Web Development Workshop
      Duration: 2 hours
      Expected participants: 30

      Budget and schedule pending approval.`,
  },
];

type Props = {
  versions: {
    version: number;
    date: string;
    uploader: string;
    changeNote: string;
  }[];
  selectedVersion: number;
  onVersionSelect: (version: number) => void;
};

export default function VersionHistory({
  versions,
  selectedVersion,
  onVersionSelect,
}: Props) {
  return (
    <Card role="region" aria-label="Version history">
      <CardHeader>
        <CardTitle>
          <h2>Version history</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {versions.map((entry, index) => {
            const selected = entry.version === selectedVersion;
            return (
              <div key={entry.version} role="listitem">
                <Item
                  size="sm"
                  variant={selected ? "muted" : "outline"}
                  render={
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onVersionSelect(entry.version)}
                    />
                  }
                >
                  <ItemContent className="min-w-0 [overflow-wrap:anywhere]">
                    <ItemTitle>
                      v{entry.version}
                      {index === 0 && <Badge>Current</Badge>}
                    </ItemTitle>
                    <ItemDescription>{entry.changeNote}</ItemDescription>
                    <ItemDescription>
                      {entry.uploader}, {entry.date}
                    </ItemDescription>
                  </ItemContent>
                  {selected && (
                    <ItemActions>
                      <CheckIcon className="size-4" aria-hidden="true" />
                    </ItemActions>
                  )}
                </Item>
              </div>
            );
          })}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
