import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkPagination } from "./pagination.helper.js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || new URL(databaseUrl).pathname !== "/docstack_test") {
  throw new Error("Integration tests must use the docstack_test database");
}

const ORIGIN = "http://localhost:5173";
const EMAILJS_URL = "https://api.emailjs.com/api/v1.0/email/send";

process.env.FRONTEND_ORIGIN = ORIGIN;
process.env.NODE_ENV = "test";
process.env.EMAILJS_SERVICE_ID = "test-service";
process.env.EMAILJS_TEMPLATE_ID = "test-template";
process.env.EMAILJS_PUBLIC_KEY = "test-public-key";
process.env.EMAILJS_PRIVATE_KEY = "test-private-key";

type EmailRequest = {
  template_params: {
    to_email: string;
    workspace_name: string;
    role: string;
    token: string;
  };
};

const emailRequests: EmailRequest[] = [];
const originalFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  if (String(input) === EMAILJS_URL) {
    emailRequests.push(JSON.parse(String(init?.body)) as EmailRequest);
    return new Response("OK", { status: 200 });
  }

  return originalFetch(input, init);
};

const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");

let server: Server;
let baseUrl: string;
let ownerId = "";
let inviteeId = "";
let workspaceId = "";
let ownerCookie = "";
let inviteeCookie = "";

const ownerEmail = `owner-${randomUUID()}@example.com`;
const inviteeEmail = `invitee-${randomUUID()}@example.com`;
const password = "TestPassword123!";

async function request(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string
): Promise<Response> {
  const headers = new Headers({ Origin: ORIGIN });

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (cookie) {
    headers.set("Cookie", cookie);
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function registerAndLogin(email: string): Promise<{
  id: string;
  cookie: string;
}> {
  const registration = await request("POST", "/auth/register", {
    name: "Invitation Test User",
    email,
    password,
  });

  assert.equal(registration.status, 201);
  const user = (await registration.json()) as { id: string };

  const login = await request("POST", "/auth/login", { email, password });
  assert.equal(login.status, 200);

  const setCookie = login.headers.get("set-cookie");
  assert.ok(setCookie);

  return {
    id: user.id,
    cookie: setCookie.split(";")[0]!,
  };
}

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
    server.once("error", reject);
  });

  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  const owner = await registerAndLogin(ownerEmail);
  ownerId = owner.id;
  ownerCookie = owner.cookie;

  const invitee = await registerAndLogin(inviteeEmail);
  inviteeId = invitee.id;
  inviteeCookie = invitee.cookie;

  const workspace = await db.orm.public.Workspace.create({
    name: "Invitation Test Workspace",
    ownerId,
  });
  workspaceId = workspace.id;
});

after(async () => {
  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    if (workspaceId) {
      await db.orm.public.Workspace
        .where({ id: workspaceId })
        .deleteAll();
    }

    if (inviteeId) {
      await db.orm.public.User.where({ id: inviteeId }).deleteAll();
    }

    if (ownerId) {
      await db.orm.public.User.where({ id: ownerId }).deleteAll();
    }
  } finally {
    globalThis.fetch = originalFetch;
    await db.close();
  }
});

test("Invitation endpoints enforce permissions and token state", async () => {
  const createResponse = await request(
    "POST",
    `/workspaces/${workspaceId}/invitations`,
    { email: inviteeEmail, role: "EDITOR" },
    ownerCookie
  );

  assert.equal(createResponse.status, 201);

  const created = (await createResponse.json()) as Record<string, unknown>;
  assert.equal(created.email, inviteeEmail);
  assert.equal(created.role, "EDITOR");
  assert.equal("token" in created, false);
  assert.equal("tokenHash" in created, false);

  const token = emailRequests[0]?.template_params.token;
  assert.ok(token);
  assert.match(token, /^[a-f0-9]{64}$/);

  const listResponse = await request(
    "GET",
    `/workspaces/${workspaceId}/invitations`,
    undefined,
    ownerCookie
  );

  assert.equal(listResponse.status, 200);
  const listed = (await listResponse.json()) as Array<Record<string, unknown>>;
  assert.equal(listed.length, 1);
  assert.equal("tokenHash" in listed[0]!, false);

  const nonOwnerResponse = await request(
    "GET",
    `/workspaces/${workspaceId}/invitations`,
    undefined,
    inviteeCookie
  );
  assert.equal(nonOwnerResponse.status, 403);

  const nonOwnerCreateResponse = await request(
    "POST",
    `/workspaces/${workspaceId}/invitations`,
    { email: `not-owner-${randomUUID()}@example.com`, role: "VIEWER" },
    inviteeCookie
  );
  assert.equal(nonOwnerCreateResponse.status, 403);

  const wrongEmailAcceptResponse = await request(
    "POST",
    "/invitations/accept",
    { token },
    ownerCookie
  );
  assert.equal(wrongEmailAcceptResponse.status, 403);

  const invalidTokenResponse = await request(
    "POST",
    "/invitations/accept",
    { token: "0".repeat(64) },
    inviteeCookie
  );
  assert.equal(invalidTokenResponse.status, 404);

  const acceptResponse = await request(
    "POST",
    "/invitations/accept",
    { token },
    inviteeCookie
  );

  assert.equal(acceptResponse.status, 200);
  assert.deepEqual(await acceptResponse.json(), {
    workspaceId,
    role: "EDITOR",
  });

  const reusedTokenResponse = await request(
    "POST",
    "/invitations/accept",
    { token },
    inviteeCookie
  );
  assert.equal(reusedTokenResponse.status, 409);

  const listAfterAccept = await request(
    "GET",
    `/workspaces/${workspaceId}/invitations`,
    undefined,
    ownerCookie
  );

  assert.deepEqual(await listAfterAccept.json(), []);

  const secondInvite = await request(
    "POST",
    `/workspaces/${workspaceId}/invitations`,
    { email: `revoke-${randomUUID()}@example.com`, role: "VIEWER" },
    ownerCookie
  );

  assert.equal(secondInvite.status, 201);
  const secondInvitation = (await secondInvite.json()) as { id: string };

  const revokeResponse = await request(
    "DELETE",
    `/workspaces/${workspaceId}/invitations/${secondInvitation.id}`,
    undefined,
    ownerCookie
  );

  assert.equal(revokeResponse.status, 204);

  const revokedToken = emailRequests[1]?.template_params.token;
  assert.ok(revokedToken);

  const revokedAcceptResponse = await request(
    "POST",
    "/invitations/accept",
    { token: revokedToken },
    inviteeCookie
  );
  assert.equal(revokedAcceptResponse.status, 409);

  const expiredInvite = await request(
    "POST",
    `/workspaces/${workspaceId}/invitations`,
    { email: `expired-${randomUUID()}@example.com`, role: "VIEWER" },
    ownerCookie
  );

  assert.equal(expiredInvite.status, 201);
  const expiredInvitation = (await expiredInvite.json()) as { id: string };

  const expiredToken = emailRequests[2]?.template_params.token;
  assert.ok(expiredToken);

  await db.orm.public.Invitation
    .where({ id: expiredInvitation.id })
    .updateAll({ expiresAt: new Date(Date.now() - 1000) });

  const expiredAcceptResponse = await request(
    "POST",
    "/invitations/accept",
    { token: expiredToken },
    inviteeCookie
  );
  assert.equal(expiredAcceptResponse.status, 409);
});
test("Invitation listing supports pagination", async () => {
  const path = `/workspaces/${workspaceId}/invitations`;

  for (let i = 1; i <= 3; i++) {
    const response = await request(
      "POST",
      path,
      {
        email: `pagination-${randomUUID()}@example.com`,
        role: "VIEWER"
      },
      ownerCookie
    );

    assert.equal(response.status, 201);
  }

  await checkPagination(query =>
    request("GET", `${path}${query}`, undefined, ownerCookie)
  );
});