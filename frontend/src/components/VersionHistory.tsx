import { CheckIcon } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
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
  /** One version when previewing, up to two when comparing. */
  selected: number[];
  comparing: boolean;
  onVersionSelect: (version: number) => void;
  onCompareToggle: () => void;
};

export default function VersionHistory({
  versions,
  selected,
  comparing,
  onVersionSelect,
  onCompareToggle,
}: Props) {
  const older = Math.min(...selected);

  return (
    <Card role="region" aria-label="Version history">
      <CardHeader>
        <CardTitle>
          <h2>Version history</h2>
        </CardTitle>
        {comparing && (
          <CardDescription aria-live="polite">
            Pick two versions ({selected.length} of 2 selected).
          </CardDescription>
        )}
        {versions.length > 1 && (
          <CardAction>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onCompareToggle}
            >
              {comparing ? "Close comparison" : "Compare versions"}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <ItemGroup>
          {versions.map((entry, index) => {
            const isSelected = selected.includes(entry.version);
            return (
              <div key={entry.version} role="listitem">
                <Item
                  size="sm"
                  variant={isSelected ? "muted" : "outline"}
                  render={
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onVersionSelect(entry.version)}
                    />
                  }
                >
                  <ItemContent className="min-w-0 text-left [overflow-wrap:anywhere]">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      v{entry.version}
                      {index === 0 && <Badge>Current</Badge>}
                      {comparing && isSelected && selected.length === 2 && (
                        <Badge variant="outline">
                          {entry.version === older ? "Older" : "Newer"}
                        </Badge>
                      )}
                    </div>
                    {entry.changeNote && (
                      <ItemDescription className="line-clamp-none whitespace-pre-wrap">
                        {entry.changeNote}
                      </ItemDescription>
                    )}
                    <ItemDescription>
                      {entry.uploader}, {entry.date}
                    </ItemDescription>
                  </ItemContent>
                  {isSelected && (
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
