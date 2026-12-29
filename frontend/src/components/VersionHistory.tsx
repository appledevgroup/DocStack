import { Button } from "./ui/button";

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
  versions: { version: number; date: string; uploader: string; changeNote: string }[];
  selectedVersion: number;
  onVersionSelect: (version: number) => void;
};

export default function VersionHistory({ versions, selectedVersion, onVersionSelect }: Props) {
  return (
    <section aria-label="Version history" className="min-w-0 rounded-2xl border border-outline bg-surface p-4">
      <h2 className="mb-3 text-title">Version history</h2>
      <ol className="space-y-2">
        {versions.map((entry, index) => (
          <li key={entry.version}>
            <Button
              type="button"
              variant="ghost"
              aria-pressed={entry.version === selectedVersion}
              onClick={() => onVersionSelect(entry.version)}
              className={`h-auto w-full flex-col items-start justify-start whitespace-normal rounded-xl border p-3 text-left ${entry.version === selectedVersion
                  ? "border-secondary bg-secondary-container/30"
                  : "border-outline-subtle hover:bg-surface-elevated"
                }`} >
              <span className="font-mono text-title">v{entry.version}{index === 0 && " (current)"}</span>
              <span className="block text-body">{entry.changeNote}</span>
              <span className="block text-label-md text-on-surface-muted">{entry.uploader}, {entry.date}</span>
            </Button>
          </li>
        ))}
      </ol>
    </section>
  );
}