import { type FormEvent, useEffect, useState } from "react";
import AppLayout from "../components/AppLayout";
import Dropdown from "../components/Dropdown";
import { ConfirmModal } from "../components/Modal";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Field, FieldError } from "../components/ui/field";
import { Input } from "../components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "../components/ui/item";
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
          <h1 className="font-display text-2xl">Members and access</h1>
          <p className="text-sm [overflow-wrap:anywhere] text-muted-foreground">
            Who can see and change files in {current.name}.
          </p>
        </div>
        {isOwner && (
          <form
            onSubmit={invite}
            className="flex flex-col gap-3 sm:flex-row sm:items-start"
          >
            <Field data-invalid={Boolean(error)} className="min-w-0 sm:flex-1">
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                aria-label="Email to invite"
                placeholder="Email address"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "invite-error" : undefined}
              />
              {error && <FieldError id="invite-error">{error}</FieldError>}
            </Field>
            <Dropdown
              label="Role for invite"
              value={role}
              options={roleOptions}
              onChange={(v) => setRole(v as Role)}
              className="w-full sm:w-32"
            />
            <Button type="submit">Send invite</Button>
          </form>
        )}
        <ul className="flex flex-col gap-2">
          {members.map((member) => (
            <li key={member.id}>
              <Item variant="outline">
                <ItemContent className="min-w-0 basis-40">
                  <ItemTitle>{member.name}</ItemTitle>
                  <ItemDescription className="truncate">
                    {member.email}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  {member.role === "OWNER" || !isOwner ? (
                    <Badge variant="secondary">{roleLabels[member.role]}</Badge>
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
                              m.id === member.id
                                ? { ...m, role: v as Role }
                                : m,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => setRemoving(member)}
                      >
                        Remove
                      </Button>
                    </>
                  )}
                </ItemActions>
              </Item>
            </li>
          ))}
          {isOwner &&
            invites.map((pending) => (
              <li key={pending.email}>
                <Item variant="outline">
                  <ItemContent className="min-w-0 basis-40">
                    <ItemTitle className="max-w-full">
                      <span className="truncate">{pending.email}</span>
                    </ItemTitle>
                    <ItemDescription>
                      Invite pending as {roleLabels[pending.role]}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      variant="destructive"
                      onClick={() =>
                        setInvites(invites.filter((i) => i !== pending))
                      }
                    >
                      Revoke
                    </Button>
                  </ItemActions>
                </Item>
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
