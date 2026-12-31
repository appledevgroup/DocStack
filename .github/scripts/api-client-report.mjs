// Writes the description of the API client pull request from the typecheck
// output. Used by .github/workflows/api-client-sync.yml.
//
// Reads these environment variables:
//   TSC_OUTPUT    file with the output of `tsc --noEmit --pretty false`
//   TSC_EXIT      tsc's exit code
//   BODY_FILE     where to write the description
//   BRANCH        the pull request's branch
//   HEAD_SHA      the commit that was typechecked
//   TRIGGER_SHA   the main commit that started the run
//   TRIGGER_TITLE first line of that commit's message, empty for manual runs
//   ACTOR         who started a manual run
//   GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID (set by Actions)
import { readFileSync, writeFileSync } from "node:fs";

const env = process.env;
const repo = `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}`;
const output = readFileSync(env.TSC_OUTPUT, "utf8").trimEnd();
const failed = env.TSC_EXIT !== "0";

// Keeps the description under GitHub's 65,536 character limit.
const maxRows = 50;
const maxOutput = 30_000;

// One error per line, as in: src/pages/X.tsx(42,7): error TS2339: Message.
// Longer messages continue on indented lines.
const errors = [];
for (const line of output.split("\n")) {
  const match = line.match(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/);
  if (match) {
    const [, file, row, column, code, message] = match;
    errors.push({ file, row, column, code, message });
  } else if (/^\s/.test(line) && errors.length > 0) {
    errors.at(-1).message += ` ${line.trim()}`;
  }
}

/** Makes text safe inside a Markdown table cell. */
const cell = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "\\|");

const lines = [
  "Regenerates `frontend/src/api/schema.d.ts` from the OpenAPI files in `backend/docs`.",
  "",
  env.TRIGGER_TITLE
    ? `Started by ${repo}/commit/${env.TRIGGER_SHA} (${cell(env.TRIGGER_TITLE)}).`
    : `Started manually by \`${env.ACTOR}\`, from ${repo}/commit/${env.TRIGGER_SHA}.`,
  `[Workflow run](${repo}/actions/runs/${env.GITHUB_RUN_ID})`,
  "",
];

if (!failed) {
  lines.push(
    "### ✅ The frontend typechecks with the new types",
    "",
    "This is ready to review and merge.",
  );
} else {
  const count = errors.length;
  lines.push(
    count > 0
      ? `### ⚠️ ${count} type ${count === 1 ? "error" : "errors"} with the new types`
      : "### ⚠️ The typecheck failed",
    "",
    `Fix the frontend code on the \`${env.BRANCH}\` branch, then mark this pull request as ready for review.`,
    "",
  );
  if (count > 0) {
    lines.push("| File | Error |", "| --- | --- |");
    for (const error of errors.slice(0, maxRows)) {
      const link = `${repo}/blob/${env.HEAD_SHA}/frontend/${error.file}#L${error.row}`;
      lines.push(
        `| [\`${error.file}:${error.row}\`](${link}) | ${error.code}: ${cell(error.message)} |`,
      );
    }
    if (count > maxRows)
      lines.push("", `${count - maxRows} more in the full output below.`);
    lines.push("");
  }
  const shown =
    output.length > maxOutput
      ? `${output.slice(0, maxOutput)}\n… (cut off, see the workflow run)`
      : output;
  lines.push(
    "<details><summary>Full typecheck output</summary>",
    "",
    "```",
    shown.replaceAll("```", "'''"),
    "```",
    "",
    "</details>",
  );
}

lines.push(
  "",
  "---",
  "",
  "Opened by the **Sync API client** workflow. When the backend spec changes again, it regenerates the client on this branch and updates this description. Commits pushed to the branch are kept.",
);

writeFileSync(env.BODY_FILE, `${lines.join("\n")}\n`);
console.log(
  failed
    ? `${errors.length} type ${errors.length === 1 ? "error" : "errors"}`
    : "Typecheck passes",
);
