# Activity history and operational endpoints

## Activity history

`GET /api/v1/workspaces/:workspaceId/activity` returns activity for the
requested workspace. The caller must have a valid session and must currently
be an owner, editor, or viewer in that workspace. A removed member cannot read
its activity.

Optional query parameters:

- `limit`: 1–100 entries (default 25).
- `offset`: non-negative offset up to 100000 (default 0).
- `actionType`: `UPLOAD`, `UPDATE`, `RESTORE`, `DELETE`, `MEMBER_ADD`,
  `MEMBER_REMOVE`, or `ROLE_CHANGE`.
- `actorId`: show only actions performed by this user.

For example, send the session cookie with:

```http
GET /api/v1/workspaces/WORKSPACE_ID/activity?limit=25&actionType=UPLOAD
```

Successful response:

```json
{
  "items": [
    {
      "id": "activity-id",
      "workspaceId": "workspace-id",
      "actor": { "id": "user-id", "name": "Aditya" },
      "actionType": "UPLOAD",
      "targetType": "VERSION",
      "targetId": "version-id",
      "details": { "fileId": "file-id", "versionNumber": 1 },
      "createdAt": "2026-01-01T10:00:00.000Z"
    }
  ],
  "nextOffset": null
}
```

Use `nextOffset` to request another page; `null` means there is no next page.
Entries are ordered by timestamp, then ID, both descending. Since this uses
an offset, new entries appearing between requests can shift subsequent pages;
refresh from the first page to see the latest activity. Invalid parameters
return `400`, missing/expired authentication `401`, a non-member `403`, and an
unknown workspace `404`. Activity details are restricted to approved fields;
credentials, invitation tokens, and file contents are not returned.

The backend records `MEMBER_ADD` when the owner membership is created or an
invitation is accepted; the actor for acceptance is the user who accepts.
Membership removals, role changes, file uploads, new versions, and restores
are already recorded by their feature services. These database writes happen
in the same transaction as their activity record.

**File-deletion integration:** the file-deletion endpoint is not present in
current `main`. PR #22 contains a deletion implementation that writes a
`DELETE` activity in its transaction. When that PR is merged, retain its
activity write and test it together with this endpoint. Until then, there is
no file-delete action to log; existing data cannot be backfilled reliably.

## Health and readiness

- `GET /health`: confirms Express is responding. It does not check PostgreSQL.
- `GET /ready`: runs a small PostgreSQL query. Returns `200` with
  `{"status":"ok","database":"connected"}` when reachable, or `503` if
  the query fails or does not finish within two seconds. It does not verify
  every table, migration, storage backend, or external email service.

Both routes are public so a deployment platform can probe them. Configure
network exposure according to the deployment's needs.

## OpenAPI

`GET /api/openapi.json` serves one OpenAPI 3.0 document for the endpoints
currently implemented in this branch: auth, workspaces, memberships,
invitations, folders, versions, comparison, activity, health, and readiness.
The backend loads and combines the feature specifications at startup from
`docs/core.openapi.yaml`, `docs/auth.openapi.yaml`,
`docs/version.openapi.yaml`, and `docs/comparison.openapi.yaml`. Include those
files when packaging or deploying the backend. Future features must update the
relevant spec (or add a spec to the combiner) before they appear in this
published document. API paths proposed in planning docs are not automatically
implemented or included.

OpenAPI is machine-readable; this branch does not install a Swagger UI. A
frontend developer can import `/api/openapi.json` into an OpenAPI-compatible
client. For local validation:

```sh
npx tsx -e 'import {buildOpenApi} from "./src/operations/openapi.ts"; import {writeFileSync} from "node:fs"; writeFileSync("/tmp/docstack-openapi.json", JSON.stringify(buildOpenApi(), null, 2));'
npx --yes @redocly/cli lint /tmp/docstack-openapi.json --extends minimal
```

Run the backend integration suite with `npm test` using an initialized,
isolated `docstack_test` database as described in `LOCAL_SETUP.md`.
