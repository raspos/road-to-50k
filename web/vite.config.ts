import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base './' ensures GitHub Pages works cleanly under /road-to-50k/ or any custom path
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1200,
  },
});
