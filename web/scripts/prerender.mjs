// Publish the same chapter text, figures and initial assumptions that React hydrates.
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
  const { default: Story, loadArticle } = await server.ssrLoadModule("/src/Story.tsx");
  const story = renderToString(createElement(Story, { initialArticle: await loadArticle() }));
  const file = new URL("../dist/index.html", import.meta.url);
  const html = await readFile(file, "utf8");
  const manifest = JSON.parse(await readFile(new URL("../dist/.vite/manifest.json", import.meta.url), "utf8"));
  const entry = Object.values(manifest).find(chunk => chunk.isEntry);
  const initial = (entry?.dynamicImports ?? []).map(id => manifest[id]).filter(Boolean);
  const styles = [...new Set(initial.flatMap(chunk => chunk.css ?? []))].map(path => `<link rel="stylesheet" href="./${path}">`);
  const modules = initial.map(chunk => `<link rel="modulepreload" href="./${chunk.file}">`);
  const mount = '<div id="root"></div>';
  if (!html.includes(mount)) throw new Error("Missing React mount in built HTML");
  await writeFile(file, html.replace("</head>", [...styles, ...modules, "</head>"].join("\n"))
    .replace(mount, () => '<div id="root">' + story + "</div>"));
} finally {
  await server.close();
}
