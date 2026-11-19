import { resolve } from "node:path";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// One HTML page per section: / (home), /research/ and /zoziologie/.
export default defineConfig({
  plugins: [vue()],
  appType: "mpa",
  build: {
    rolldownOptions: {
      input: {
        home: resolve(import.meta.dirname, "index.html"),
        research: resolve(import.meta.dirname, "research/index.html"),
        zoziologie: resolve(import.meta.dirname, "zoziologie/index.html"),
      },
    },
  },
});
