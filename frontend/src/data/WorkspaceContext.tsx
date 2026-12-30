import { createContext, useContext, useState } from "react";
import type { Role } from "./team";

export type Workspace = { id: string; name: string; role: Role };

function useWorkspaceState() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([
    { id: "w1", name: "Team Workspace", role: "OWNER" },
    { id: "w2", name: "Design Club", role: "VIEWER" },
  ]);
  const [currentId, setCurrentId] = useState("w1");
  const current = workspaces.find((w) => w.id === currentId) ?? workspaces[0];

  function add(name: string, role: Role = "OWNER") {
    const id = `w${Date.now()}`;
    setWorkspaces((list) => [...list, { id, name, role }]);
    setCurrentId(id);
  }

  return {
    workspaces,
    current,
    canEdit: current.role !== "VIEWER",
    isOwner: current.role === "OWNER",
    select: setCurrentId,
    add,
  };
}

const Context = createContext<ReturnType<typeof useWorkspaceState> | null>(
  null,
);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  return <Context value={useWorkspaceState()}>{children}</Context>;
}

export function useWorkspace() {
  const context = useContext(Context);
  if (!context)
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
