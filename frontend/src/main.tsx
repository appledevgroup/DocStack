import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { RepositoriesProvider } from "./data/RepositoriesContext";
import { WorkshopItemsProvider } from "./data/WorkshopItemsContext";
import { WorkspaceProvider } from "./data/WorkspaceContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <WorkspaceProvider>
        <WorkshopItemsProvider>
          <RepositoriesProvider>
            <App />
          </RepositoriesProvider>
        </WorkshopItemsProvider>
      </WorkspaceProvider>
    </BrowserRouter>
  </StrictMode>,
);
