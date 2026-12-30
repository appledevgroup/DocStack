import { useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { useWorkspace } from "../data/WorkspaceContext";

export default function InvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { add } = useWorkspace();
  const valid = /^[a-f0-9]{64}$/.test(params.get("token") ?? "");

  return (
    <AppLayout>
      <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-16">
        <h1 className="font-display text-headline">
          {valid ? "You’re invited" : "Invitation link is invalid"}
        </h1>
        <p className="text-body text-on-surface-muted">
          {valid
            ? "Accept to join this workspace as an editor."
            : "Ask the workspace owner to send a new invitation."}
        </p>
        {valid && (
          <button
            type="button"
            className="rounded-full bg-primary px-5 py-2.5 text-label text-on-primary"
            onClick={() => {
              add("Invited Workspace", "EDITOR");
              navigate("/");
            }}
          >
            Accept invitation
          </button>
        )}
      </main>
    </AppLayout>
  );
}
