import type { Version } from "../data/WorkshopItemsContext";
import { formatSize } from "../data/workshop";
import { Button } from "./ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";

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
        <p className="px-5 pt-5 text-body text-on-surface-muted">
          A line-by-line comparison isn't available for these versions.
        </p>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {[from, to].map((entry) => (
            <section
              key={entry.version}
              aria-label={`Version ${entry.version}`}
              className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-outline p-4 [overflow-wrap:anywhere]"
            >
              <h3 className="text-title">v{entry.version}</h3>
              <p className="text-body">
                {entry.uploader}, {entry.date}
              </p>
              <p className="text-body text-on-surface-muted">
                {entry.blob
                  ? formatSize(entry.blob.size)
                  : "File size not available"}
              </p>
              {entry.changeNote && (
                <p className="text-body whitespace-pre-wrap">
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

  const cell = "w-1/2 whitespace-pre-wrap align-top [overflow-wrap:anywhere]";
  return (
    // shadcn/ui has no diff view, so the monospace text and the line colours are ours.
    <div className="font-mono">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">v{from.version}</TableHead>
            <TableHead scope="col">v{to.version}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {diffLines(from.content, to.content).map((row, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: diff rows are static and have no other id.
            <TableRow key={index}>
              <TableCell className={cell}>
                {row.same || row.left === undefined ? (
                  row.left
                ) : (
                  <del className="block bg-destructive/10 no-underline">
                    - {row.left}
                  </del>
                )}
              </TableCell>
              <TableCell className={cell}>
                {row.same || row.right === undefined ? (
                  row.right
                ) : (
                  <ins className="block bg-primary/10 no-underline">
                    + {row.right}
                  </ins>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
