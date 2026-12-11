import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import Story, { loadArticle } from "./Story";
import "./styles.css";

const mount = document.getElementById("root")!;
if (mount.hasChildNodes()) {
  loadArticle().then(initialArticle => hydrateRoot(mount,
    <StrictMode><Story initialArticle={initialArticle} /></StrictMode>
  )).catch(() => {
    const message = document.createElement("p");
    message.className = "container article-status";
    message.setAttribute("role", "alert");
    message.textContent = "인터랙티브 기능을 불러오지 못했습니다. 본문을 읽거나 새로고침해 다시 시도할 수 있습니다.";
    mount.prepend(message);
  });
} else {
  createRoot(mount).render(<StrictMode><Story /></StrictMode>);
}
