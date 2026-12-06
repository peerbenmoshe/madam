import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The font's @font-face rules: upright only, every weight in one file. Vite
// copies the files it names into /assets (docs/design-brief.md §4).
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "./index.css";
import App from "./App.tsx";
import RowsSpike from "./spike/RowsSpike.tsx";

// SPIKE: /spike shows the rows spike; every other path the app as before.
const isSpike = window.location.pathname.startsWith("/spike");

createRoot(document.getElementById("root")!).render(
  <StrictMode>{isSpike ? <RowsSpike /> : <App />}</StrictMode>,
);
