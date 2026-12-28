import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { articleData } from "./src/articleData";

const dataPath = fileURLToPath(new URL("./public/data/road_to_50k_data.json", import.meta.url));
const dataset = JSON.parse(readFileSync(dataPath, "utf8"));
const korea = dataset.race.countries.KOR;
const articleId = "virtual:road-to-50k-article";

// Relative base './' ensures GitHub Pages works cleanly under /road-to-50k/ or any custom path
export default defineConfig({
  base: "./",
  define: {
    __COVER_DATA__: JSON.stringify({ hero: dataset.hero, series: korea.series_1980_2025, milestones: korea.first_reached }),
  },
  plugins: [
    react(),
    {
      name: "article-data",
      resolveId(id) {
        if (id === articleId) return "\0" + id;
      },
      load(id) {
        if (id !== "\0" + articleId) return;
        this.addWatchFile(dataPath);
        const current = JSON.parse(readFileSync(dataPath, "utf8"));
        return "export default JSON.parse(" + JSON.stringify(JSON.stringify(articleData(current))) + ")";
      },
    },
  ],
  build: {
    rollupOptions: { input: { film: "index.html", analysis: "analysis.html" } },
    manifest: true,
    chunkSizeWarningLimit: 1200,
  },
});
