import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@/styles/index.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("Workspace root is missing.");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
