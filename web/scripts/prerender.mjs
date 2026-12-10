// Publish a readable cover in the initial HTML, before React or the chapter data loads.
import { readFile, writeFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
  logLevel: "error",
});
try {
  const { default: Story } = await server.ssrLoadModule("/src/Story.tsx");
  const cover = renderToString(createElement(Story));
  const file = new URL("../dist/index.html", import.meta.url);
  const html = await readFile(file, "utf8");
  const mount = '<div id="root"></div>';
  if (!html.includes(mount)) throw new Error("Missing React mount in built HTML");
  await writeFile(file, html.replace(mount, () => '<div id="root">' + cover + "</div>"));
} finally {
  await server.close();
}
