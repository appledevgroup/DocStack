import Icon from "./Icon";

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

type VersionHistoryProps = {
  selectedVersion: number;
  onVersionSelect: (version: number) => void;
};

export default function VersionHistory({
  selectedVersion,
  onVersionSelect,
}: VersionHistoryProps) {
  return (
    <section aria-labelledby="history-title" className="min-w-0 rounded-2xl border border-outline bg-surface">
      <h2 id="history-title" className="flex items-center gap-2 border-b border-outline-subtle px-5 py-4 text-title">
        <Icon name="history" className="text-[22px] text-secondary" />
        Version history
      </h2>
      <div className="border-b border-outline-subtle px-4 py-4">
        <p className="text-label">Version timeline</p>
        <div className="relative mt-2 flex h-20 justify-between">
          <svg aria-hidden="true" viewBox="0 0 100 80" preserveAspectRatio="none" className="absolute inset-y-0 left-10 h-full w-[calc(100%-5rem)] text-primary">
            <path d="M0 20 C45 20 55 60 100 60" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth="1.5" fill="none" />
          </svg>
          {versions.slice().reverse().map((entry) => (
            <button
              key={entry.version}
              type="button"
              aria-label={`Preview revision ${entry.version}`}
              aria-pressed={entry.version === selectedVersion}
              onClick={() => onVersionSelect(entry.version)}
              className={`relative flex h-10 items-center gap-2 rounded-full bg-surface px-2 font-mono text-sm hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-secondary ${entry.current ? "flex-row-reverse self-end text-primary" : "self-start text-secondary"}`}
            >
              v{entry.version}
              <span className={`size-3 rounded-full border-2 border-surface bg-current ${entry.version === selectedVersion ? "ring-2 ring-current ring-offset-2 ring-offset-surface" : "ring-1 ring-current"}`} />
            </button>
          ))}
        </div>
      </div>
      <ol className="space-y-4 p-4">
        {versions.map((entry) => {
          const selected = entry.version === selectedVersion;
          return (
            <li key={entry.version}>
              <p className="mb-2 flex items-center gap-2 text-xs text-on-surface-muted">
                <span className="size-2 rounded-full bg-secondary" />{entry.date}
              </p>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onVersionSelect(entry.version)}
                className={`w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary motion-reduce:transition-none ${
                  selected
                    ? "border-secondary bg-secondary-container/30"
                    : "border-outline-subtle hover:border-secondary-border hover:bg-surface-elevated"
                }`}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-title">v{entry.version}</span>
                  {entry.current && (
                    <span className="rounded-full border border-primary-border bg-primary-container px-2 py-0.5 text-label-md text-on-primary-container">
                      Current
                    </span>
                  )}
                  <Icon
                    name={selected ? "radio_button_checked" : "radio_button_unchecked"}
                    className={`ml-auto text-[20px] ${selected ? "text-secondary" : "text-on-surface-muted"}`}
                  />
                </span>
                <span className="mt-3 block text-body text-on-surface">{entry.changeNote}</span>
                <span className="mt-2 block text-label-md text-on-surface-muted">
                  <span className="sr-only">Uploaded by </span>
                  {entry.uploader}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
