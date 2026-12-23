
import { Navigate, Route, Routes } from "react-router-dom";
import HomePage from "./pages/HomePage";
import RepositoriesPage from "./pages/RepositoriesPage";
import WorkshopPage from "./pages/WorkshopPage";
import FilePage from "./pages/FilePage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route path="/repositories" element={<RepositoriesPage />} />

      <Route
        path="/repositories/workshop"
        element={<WorkshopPage />}
      />

      <Route
        path="/repositories/workshop/files/event-proposal"
        element={<FilePage />}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

