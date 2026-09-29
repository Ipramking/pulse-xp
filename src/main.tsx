import { createRoot } from "react-dom/client";
import { IconContext } from "@phosphor-icons/react";
import App from "./App.tsx";
import "./index.css";

// Duotone is the default icon weight app-wide - a friendlier, more distinctive
// look than a plain thin outline. Individual icons can still override via a
// `weight` prop (e.g. the bottom nav fills the active tab's icon).
createRoot(document.getElementById("root")!).render(
  <IconContext.Provider value={{ weight: "duotone", size: 24 }}>
    <App />
  </IconContext.Provider>
);
