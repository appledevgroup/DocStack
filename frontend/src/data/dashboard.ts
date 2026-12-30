// Mock data for the dashboard until it is wired to the backend.

import { versions } from "../components/VersionHistory";
import { files, type RepositoryItem } from "./workshop";

export const currentUser = {
  name: "Alex",
  email: "alex@example.com",
};

export const currentWorkspace = {
  name: "Team Workspace",
  role: "Owner",
};

export type Repository = {
  name: string;
  description: string;
  fileCount: number;
  updatedAt: string;
  path?: string;
};

const initialFileIds = new Set(files.map((file) => file.id));

export function getRepositories(workshopFiles: RepositoryItem[]): Repository[] {
  // New uploads are added to the end of the list.
  const latestUpload = workshopFiles
    .filter((file) => !initialFileIds.has(file.id))
    .at(-1);

  return [
    {
      name: "Workshop",
      description: "Event proposals, schedules, and planning documents.",
      fileCount: workshopFiles.length,
      updatedAt: latestUpload?.updatedAt ?? "Today, 4:17 PM",
      path: "/repositories/workshop",
    },
    {
      name: "Club Handbook",
      description: "Onboarding guides, member bylaws, and team playbooks.",
      fileCount: 8,
      updatedAt: "2 days ago",
    },
    {
      name: "Design Resources",
      description: "Brand templates, slide decks, and workshop handouts.",
      fileCount: 16,
      updatedAt: "5 days ago",
    },
    {
      name: "Meeting Notes",
      description: "Agendas, minutes, and action items from team meetings.",
      fileCount: 5,
      updatedAt: "1 week ago",
    },
  ];
}

export type SearchDocument = {
  id: string;
  name: string;
  repository: string;
  version: number;
  path?: string;
};

export function getDocuments(
  workshopFiles: RepositoryItem[],
): SearchDocument[] {
  return workshopFiles.map((file) => ({
    id: file.id,
    name: file.name,
    repository: "Workshop",
    version: file.version ?? 1,
    path: file.path,
  }));
}

const eventProposal = files.find((file) => file.name === "Event Proposal.txt");

export const featuredDocument = {
  name: "Event Proposal",
  version:
    versions.find((version) => version.current)?.version ??
    eventProposal?.version ??
    1,
  path: eventProposal?.path,
};

export type Activity = {
  id: string;
  fileName: string;
  kind: "text" | "pdf";
  summary: string;
  time: string;
  path?: string;
};

export const recentActivity: Activity[] = [
  {
    id: "a1",
    fileName: "Event Proposal.txt",
    kind: "text",
    summary: "Edited by you",
    time: "Today, 4:17 PM",
    path: eventProposal?.path,
  },
  {
    id: "a2",
    fileName: "Agenda.pdf",
    kind: "pdf",
    summary: "Uploaded by Sam",
    time: "Today, 11:06 AM",
  },
  {
    id: "a3",
    fileName: "Onboarding Checklist.txt",
    kind: "text",
    summary: "Restored v1 by Jordan",
    time: "Yesterday, 6:15 PM",
  },
];

export const notifications = [
  {
    id: "n1",
    title: "Event Proposal.txt updated to v2",
    time: "Today, 4:17 PM",
    read: false,
  },
  {
    id: "n2",
    title: "Agenda.pdf added to Workshop",
    time: "Today, 11:06 AM",
    read: false,
  },
  {
    id: "n3",
    title: "Jordan joined as Editor",
    time: "Yesterday, 6:15 PM",
    read: true,
  },
];
