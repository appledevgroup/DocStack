# Files and version management

The file and version endpoints, request bodies, roles, and status codes are in
[version.openapi.yaml](version.openapi.yaml). All routes require a session;
POST, PATCH and DELETE requests also require the configured `Origin` header
for CSRF protection. Owners and editors may upload, rename, delete and restore.
All workspace members can list, view and download. `sizeBytes` is a decimal
string to avoid JavaScript integer loss.

## Files

Paths below are relative to `/api/v1`.

| Method | Path | Result |
| --- | --- | --- |
| POST | `/repositories/:repositoryId/files` | Upload multipart `file`, optionally with `folderId` and `changeNote`. Returns `201` with `{ file, version }`. |
| GET | `/repositories/:repositoryId/files` | Returns a flat array across the repository, most recently updated first. Use `folderId` to group files. |
| GET | `/files/:fileId` | Returns file metadata, including `currentVersionId`. |
| PATCH | `/files/:fileId` | Accepts JSON `{ "name": "report.txt" }` and returns the updated metadata. |
| DELETE | `/files/:fileId` | Soft-deletes the file and returns `204`. |
| GET | `/files/:fileId/download` | Returns the current version as an attachment with the file's current name. |

Rename updates the logical filename and preserves the current version. A
deleted file is omitted from listings. Requests for that file and its versions
return `404`, while PostgreSQL retains its version records and storage references.

## Version comparison handoff

Your comparison service can import:

```ts
import { readVersionContent } from "../versions/service.js";

const first = await readVersionContent(firstVersionId, req.user.id);
const second = await readVersionContent(secondVersionId, req.user.id);
// Check first.metadata.fileId === second.metadata.fileId and matches the requested file.
// Check both metadata.mimeType values before treating contents as UTF-8 text.
const text = first.content.toString("utf8");
```

`readVersionContent(versionId, actorId)` checks the signed-in user's current
workspace membership and returns `{ metadata, fileName, content: Buffer }`.
The route calling it must use `requireAuth`; use its verified `req.user.id`,
never an ID supplied by the client. Check both versions belong to the same
requested file. A missing/deleted version gives a `VersionError` with `404`,
a non-member gets `403`, and the API's `versionErrorHandler` can translate it.
`GET /api/v1/versions/:versionId` returns authorized metadata over HTTP;
`GET /api/v1/versions/:versionId/download` returns its bytes.

## Storage

File contents are stored as immutable objects under `.data/versions/` in the
backend working directory by default. Set `DOCSTACK_STORAGE_DIR` to an absolute
path to use another private, persistent directory. PostgreSQL stores only the
storage key and version metadata. Do not send storage keys to the browser.
This local adapter is suitable for development and a single server with a
persistent private disk. It is **not** shared cloud storage and is unsuitable
for ephemeral disks or multiple servers. Replace the adapter with durable object
storage before a deployment that needs those properties.

Restored versions can reference the same immutable object. Never delete an
object while any version references it. If a database commit's outcome is
unknown, the implementation keeps the newly written object rather than risk
breaking a committed version; an operator will need a reference-aware orphan
cleanup process. Failed transactions are cleaned up on a best-effort basis.

Upload limit: 10 MiB. Allowed types: UTF-8 TXT, PDF, DOCX, and PPTX. PDF and
Office checks currently check file signatures, not full file validity; don't
assume uploaded documents are safe to render. A repository must already exist
before the initial upload.

## Concurrency

Clients first retrieve `currentVersionId` from `GET /files/:fileId`. Updates
and restores send it as `baseVersionId`. Writes lock the workspace and file,
recheck membership, then update the version pointer and activity record in one
transaction. A stale base receives `409 VERSION_CONFLICT`. Workspace locking
follows the membership service's lock order so removal and role changes are
respected. Other code modifying a file or its versions must follow the same
locking/invariant rules.

Run `npm test` with `DATABASE_URL` pointing to an initialized isolated
`docstack_test` database; see `LOCAL_SETUP.md`. The version integration test
uses its own temporary storage directory.
