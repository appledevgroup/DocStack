import { type FormEvent, useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import Dropdown from "../components/Dropdown";
import { ConfirmModal } from "../components/Modal";
import {
  initialMembers,
  type Member,
  type Role,
  roleLabels,
} from "../data/team";
import { useWorkspace } from "../data/WorkspaceContext";

const roleOptions = [
  { value: "EDITOR", label: "Editor" },
  { value: "VIEWER", label: "Viewer" },
];

const control =
  "rounded-xl border border-outline bg-surface-elevated px-3 py-2 text-body text-on-surface focus-visible:outline-2 focus-visible:outline-primary";

export default function MembersPage() {
  const { current } = useWorkspace();
  return <Members key={current.id} />;
}

const saved: Record<
  string,
  { members: Member[]; invites: { email: string; role: Role }[] }
> = {};

function Members() {
  const { current, isOwner } = useWorkspace();
  const [members, setMembers] = useState<Member[]>(
    () =>
      saved[current.id]?.members ??
      (current.id === "w1"
        ? initialMembers
        : [{ ...initialMembers[0], role: current.role }]),
  );
  const [invites, setInvites] = useState<{ email: string; role: Role }[]>(
    () => saved[current.id]?.invites ?? [],
  );
  useEffect(() => {
    saved[current.id] = { members, invites };
  }, [current.id, members, invites]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("EDITOR");
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<Member | null>(null);

  function invite(event: FormEvent) {
    event.preventDefault();
    const value = email.trim().toLowerCase();
    if ([...members, ...invites].some((person) => person.email === value)) {
      setError("This person is already a member or has been invited.");
      return;
    }
    setInvites([...invites, { email: value, role }]);
    setEmail("");
    setError("");
  }

  return (
    <AppLayout>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8 md:px-8">
        <div>
          <h1 className="font-display text-[28px] leading-9">
            Members and access
          </h1>
          <p className="text-body text-on-surface-muted">
            Who can see and change files in {current.name}.
          </p>
        </div>

        <form
          onSubmit={invite}
          hidden={!isOwner}
          className="flex flex-col gap-3 sm:flex-row sm:items-center [&[hidden]]:hidden"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email to invite"
            placeholder="Email address"
            className={`${control} min-w-0 flex-1`}
          />
          <Dropdown
            label="Role for invite"
            value={role}
            options={roleOptions}
            onChange={(v) => setRole(v as Role)}
            className="w-full sm:w-32"
          />
          <button
            type="submit"
            className="rounded-full bg-primary px-5 py-2.5 text-label text-on-primary"
          >
            Send invite
          </button>
        </form>
        {error && (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        )}

        <ul className="divide-y divide-outline border-y border-outline">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-body-lg">{member.name}</p>
                <p className="truncate text-label-md text-on-surface-muted">
                  {member.email}
                </p>
              </div>
              {member.role === "OWNER" || !isOwner ? (
                <span className="text-label text-on-surface-muted">
                  {roleLabels[member.role]}
                </span>
              ) : (
                <>
                  <Dropdown
                    label={`Role for ${member.name}`}
                    value={member.role}
                    options={roleOptions}
                    className="w-32"
                    onChange={(v) =>
                      setMembers(
                        members.map((m) =>
                          m.id === member.id ? { ...m, role: v as Role } : m,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setRemoving(member)}
                    className="text-label text-danger hover:underline"
                  >
                    Remove
                  </button>
                </>
              )}
            </li>
          ))}
          {isOwner &&
            invites.map((pending) => (
              <li
                key={pending.email}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-lg">{pending.email}</p>
                  <p className="text-label-md text-on-surface-muted">
                    Invite pending as {roleLabels[pending.role]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInvites(invites.filter((i) => i !== pending))
                  }
                  className="text-label text-danger hover:underline"
                >
                  Revoke
                </button>
              </li>
            ))}
        </ul>
      </main>

      {removing && (
        <ConfirmModal
          title="Remove member?"
          confirmLabel="Remove"
          onClose={() => setRemoving(null)}
          description={`${removing.name} will lose access to this workspace.`}
          onConfirm={() => {
            setMembers(members.filter((m) => m.id !== removing.id));
            setRemoving(null);
          }}
        />
      )}
    </AppLayout>
  );
}
