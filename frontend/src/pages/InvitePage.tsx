import { useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { Button } from "../components/ui/button";
import { useWorkspace } from "../data/WorkspaceContext";

export default function InvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { add } = useWorkspace();
  const valid = /^[a-f0-9]{64}$/.test(params.get("token") ?? "");

  return (
    <AppLayout>
      <main className="mx-auto flex max-w-md flex-col items-start gap-4 px-4 py-16">
        <h1 className="font-display text-2xl">
          {valid ? "You’re invited" : "Invitation link is invalid"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {valid
            ? "Accept to join this workspace as an editor."
            : "Ask the workspace owner to send a new invitation."}
        </p>
        {valid && (
          <Button
            type="button"
            onClick={() => {
              add("Invited Workspace", "EDITOR");
              navigate("/");
            }}
          >
            Accept invitation
          </Button>
        )}
      </main>
    </AppLayout>
  );
}
