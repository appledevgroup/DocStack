// Mock members and activity. Shapes follow the backend roles so they are easy to swap for API data.
export type Role = "OWNER" | "EDITOR" | "VIEWER";

export type Member = { id: string; name: string; email: string; role: Role };

export const roleLabels: Record<Role, string> = {
  OWNER: "Owner",
  EDITOR: "Editor",
  VIEWER: "Viewer",
};

export const initialMembers: Member[] = [
  { id: "u1", name: "Alex", email: "alex@example.com", role: "OWNER" },
  { id: "u2", name: "Jordan", email: "jordan@example.com", role: "EDITOR" },
  { id: "u3", name: "Sam", email: "sam@example.com", role: "VIEWER" },
];

export type ActivityKind = "Uploads" | "Restores" | "Deletions" | "Members";

export const activityLog: {
  id: string;
  kind: ActivityKind;
  actor: string;
  text: string;
  time: string;
}[] = [
  {
    id: "l1",
    kind: "Uploads",
    actor: "Alex",
    text: "uploaded v2 of Event Proposal.txt",
    time: "Today, 4:17 PM",
  },
  {
    id: "l2",
    kind: "Uploads",
    actor: "Sam",
    text: "uploaded Agenda.pdf",
    time: "Today, 11:06 AM",
  },
  {
    id: "l3",
    kind: "Restores",
    actor: "Jordan",
    text: "restored v1 of Onboarding Checklist.txt",
    time: "Yesterday, 6:15 PM",
  },
  {
    id: "l4",
    kind: "Members",
    actor: "Alex",
    text: "added Jordan as Editor",
    time: "Yesterday, 5:02 PM",
  },
  {
    id: "l5",
    kind: "Deletions",
    actor: "Alex",
    text: "deleted Old Budget.txt",
    time: "December 15, 2026",
  },
];
