import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" so the build works under the GitHub Pages subpath (/PonponOtoba/).
export default defineConfig({
  base: "./",
  plugins: [react()],
});
