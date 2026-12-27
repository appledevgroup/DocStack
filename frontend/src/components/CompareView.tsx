type Row = { left?: string; right?: string; same: boolean };

/** Line diff for the mock files. The backend compare endpoint replaces this later. */
function diffLines(before: string, after: string): Row[] {
  const a = before.split("\n");
  const b = after.split("\n");
  // lcs[i][j]: longest common run of lines from a[i] and b[j] onwards.
  const lcs = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const rows: Row[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) rows.push({ left: a[i++], right: b[j++], same: true });
    else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) rows.push({ left: a[i++], same: false });
    else rows.push({ right: b[j++], same: false });
  }
  return rows;
}

export default function CompareView({ from, to }: { from: { version: number; content: string }; to: { version: number; content: string } }) {
  const cell = "w-1/2 whitespace-pre-wrap px-3 py-1 align-top [overflow-wrap:anywhere]";
  return (
    <table className="w-full table-fixed border-collapse font-mono text-sm">
      <thead>
        <tr className="border-b border-outline text-left">
          <th scope="col" className={cell}>v{from.version}</th>
          <th scope="col" className={cell}>v{to.version}</th>
        </tr>
      </thead>
      <tbody>
        {diffLines(from.content, to.content).map((row, index) => (
          <tr key={index}>
            <td className={`${cell} ${!row.same && row.left !== undefined ? "bg-danger-container/40" : ""}`}>
              {!row.same && row.left !== undefined && <span aria-label="Removed">- </span>}{row.left}
            </td>
            <td className={`${cell} ${!row.same && row.right !== undefined ? "bg-primary-container" : ""}`}>
              {!row.same && row.right !== undefined && <span aria-label="Added">+ </span>}{row.right}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}