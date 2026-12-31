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

## Backend API types

`src/api/schema.d.ts` holds TypeScript types for every backend endpoint,
generated from the OpenAPI files in `backend/docs`. Don't edit it by hand.

You don't need to regenerate it yourself. When a spec change lands on `main`,
the **Sync API client** workflow regenerates the file and opens a pull request
from the `auto/api-client` branch. If the new types break frontend code, that
pull request is a draft and its description lists each type error with a link.
Fix them on that branch, then mark it ready for review.

To regenerate by hand, for example to try a spec change locally:

```bash
npm run api:generate
```

This needs the backend packages installed (`npm ci` in `backend`), but not a
running backend or database.
