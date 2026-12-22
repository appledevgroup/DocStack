import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { WorkshopItemsProvider } from "./data/WorkshopItemsContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <WorkshopItemsProvider>
        <App />
      </WorkshopItemsProvider>
    </BrowserRouter>
  </StrictMode>,
);
