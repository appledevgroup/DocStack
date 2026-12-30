# Frontend Local Setup

## Requirements

- Node.js 26.14.0
- npm 11.21.3

## Install and run

Open a terminal at the repository root, where `frontend` and `backend`
are side by side. Run `cd frontend` if you aren't already in that folder.

### Windows PowerShell

```powershell
npm.cmd ci
npm.cmd run dev
```

### macOS, Linux, or Git Bash

```bash
npm ci
npm run dev
```

Open the Local URL Vite prints, usually `http://localhost:5173/`.

To type-check and create a production build in `dist/`, run
`npm.cmd run build` in PowerShell or `npm run build` in Bash.

## Formatting and linting

Biome formats the code, sorts imports and Tailwind classes, and lints. The
pre-commit hook fixes staged files automatically and stops the commit if an
error needs a manual fix. CI runs the same checks.

```bash
npm run check      # report problems
npm run check:fix  # apply formatting and safe fixes
```

Generated files, such as `src/components/ui`, are skipped. See `biome.json`.
