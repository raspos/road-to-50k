import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import Story from "./Story";
import "./styles.css";

const mount = document.getElementById("root")!;
const story = (
  <StrictMode>
    <Story />
  </StrictMode>
);
if (mount.hasChildNodes()) {
  hydrateRoot(mount, story);
} else {
  createRoot(mount).render(story);
}
