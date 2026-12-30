import { Navigate, Route, Routes } from "react-router-dom";
import ActivityPage from "./pages/ActivityPage";
import AuthPage from "./pages/AuthPage";
import FilePage from "./pages/FilePage";
import HomePage from "./pages/HomePage";
import InvitePage from "./pages/InvitePage";
import MembersPage from "./pages/MembersPage";
import RepositoriesPage from "./pages/RepositoriesPage";
import WorkshopPage from "./pages/WorkshopPage";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route
        path="/register"
        element={<AuthPage key="register" mode="register" />}
      />
      <Route path="/" element={<HomePage />} />

      <Route path="/repositories" element={<RepositoriesPage />} />

      <Route path="/repositories/:repoId" element={<WorkshopPage />} />

      <Route
        path="/repositories/:repoId/files/:fileId"
        element={<FilePage />}
      />

      <Route path="/members" element={<MembersPage />} />
      <Route path="/activity" element={<ActivityPage />} />

      <Route path="/invitations/accept" element={<InvitePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
