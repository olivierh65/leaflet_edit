import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    lib: {
      entry: "src/main.js",
      name: "LeafletEditVueBusinessBar",
      formats: ["iife"],
      fileName: () => "leaflet-edit-business-bar.iife.js",
    },
    outDir: "dist",
    emptyOutDir: true,
    minify: false,
  },
});
