import type { Version } from "../data/WorkshopItemsContext";
import { formatSize } from "../data/workshop";
import { Button } from "./ui/button";
import {
  CodeBlock,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from "./ui/code-block";

type Row = { left?: string; right?: string; same: boolean };

/** Line diff for the mock files. The backend compare endpoint replaces this later. */
function diffLines(before: string, after: string): Row[] {
  const a = before.split("\n");
  const b = after.split("\n");
  // lcs[i][j]: longest common run of lines from a[i] and b[j] onwards.
  const lcs = Array.from({ length: a.length + 1 }, () =>
    Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] =
        a[i] === b[j]
          ? lcs[i + 1][j + 1] + 1
          : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const rows: Row[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j])
      rows.push({ left: a[i++], right: b[j++], same: true });
    else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1]))
      rows.push({ left: a[i++], same: false });
    else rows.push({ right: b[j++], same: false });
  }
  return rows;
}

type Props = {
  /** The older version, shown on the left. */
  from: Version;
  /** The newer version, shown on the right. */
  to: Version;
  onDownload: (version: Version) => void;
};

export default function CompareView({ from, to, onDownload }: Props) {
  if (from.content === undefined || to.content === undefined) {
    return (
      <div>
        <p className="px-5 pt-5 text-sm text-muted-foreground">
          A line-by-line comparison isn't available for these versions.
        </p>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {[from, to].map((entry) => (
            <section
              key={entry.version}
              aria-label={`Version ${entry.version}`}
              className="flex min-w-0 flex-col items-start gap-2 rounded-xl border p-4 [overflow-wrap:anywhere]"
            >
              <h3 className="text-base font-semibold">v{entry.version}</h3>
              <p className="text-sm">
                {entry.uploader}, {entry.date}
              </p>
              <p className="text-sm text-muted-foreground">
                {entry.blob
                  ? formatSize(entry.blob.size)
                  : "File size not available"}
              </p>
              {entry.changeNote && (
                <p className="text-sm whitespace-pre-wrap">
                  {entry.changeNote}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                disabled={!entry.blob && entry.content === undefined}
                onClick={() => onDownload(entry)}
              >
                Download v{entry.version}
              </Button>
            </section>
          ))}
        </div>
      </div>
    );
  }

  const rows = diffLines(from.content, to.content);
  // Each side is a shadcn code block that scrolls sideways on its own. Lines do
  // not wrap and blank rows fill the gaps, so the two sides stay aligned.
  const additions = rows.filter((r) => !r.same && r.right !== undefined).length;
  const deletions = rows.filter((r) => !r.same && r.left !== undefined).length;
  return (
    <div className="flex flex-col gap-3 p-5">
      <DiffStat additions={additions} deletions={deletions} />
      <div className="grid gap-4 md:grid-cols-2">
        <DiffPane
          version={from.version}
          lines={rows.map((row) => ({ text: row.left, changed: !row.same }))}
          variant="removed"
        />
        <DiffPane
          version={to.version}
          lines={rows.map((row) => ({ text: row.right, changed: !row.same }))}
          variant="added"
        />
      </div>
    </div>
  );
}

const STAT_BLOCKS = 5;

/** GitHub-style change count: "+3 −1" and five squares split by share of changes. */
function DiffStat({
  additions,
  deletions,
}: {
  additions: number;
  deletions: number;
}) {
  const total = additions + deletions;
  const added = total ? Math.round((additions / total) * STAT_BLOCKS) : 0;
  const removed = total ? STAT_BLOCKS - added : 0;
  const blocks = [
    ...Array<string>(added).fill("bg-primary"),
    ...Array<string>(removed).fill("bg-destructive"),
    ...Array<string>(STAT_BLOCKS - added - removed).fill("bg-muted"),
  ];
  return (
    <p className="flex items-center gap-2 font-mono text-sm font-semibold">
      <span className="sr-only">
        {additions} {additions === 1 ? "addition" : "additions"} and {deletions}{" "}
        {deletions === 1 ? "deletion" : "deletions"}
      </span>
      <span aria-hidden="true" className="text-primary">
        +{additions}
      </span>
      <span aria-hidden="true" className="text-destructive">
        −{deletions}
      </span>
      <span aria-hidden="true" className="flex gap-0.5">
        {blocks.map((color, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the squares are fixed slots.
            key={index}
            className={`size-2 rounded-[2px] ${color}`}
          />
        ))}
      </span>
    </p>
  );
}

function DiffPane({
  version,
  lines,
  variant,
}: {
  version: number;
  lines: { text?: string; changed: boolean }[];
  variant: "removed" | "added";
}) {
  return (
    <CodeBlock aria-label={`Version ${version}`} role="region">
      <CodeBlockHeader>
        <CodeBlockTitle>v{version}</CodeBlockTitle>
      </CodeBlockHeader>
      <CodeBlockContent>
        {lines.map((line, index) => (
          <CodeBlockLine
            // biome-ignore lint/suspicious/noArrayIndexKey: diff rows are static and have no other id.
            key={index}
            variant={
              line.changed && line.text !== undefined ? variant : "default"
            }
          >
            {line.text}
          </CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}
