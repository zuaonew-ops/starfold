// Pluginy se staví zvlášť: jeden soubor, žádné externí importy.
// "react" a "react/jsx-runtime" se překládají na tenké shimy, které si
// React vezmou z window.__dirwiseHost — díky tomu plugin skončí v jediném
// .js souboru, který jde nainstalovat jako soubor.
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const here = (rel) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^react$/, replacement: here("./plugins/shared/react.js") },
      { find: /^react\/jsx-runtime$/, replacement: here("./plugins/shared/jsx-runtime.js") },
    ],
  },
  esbuild: { jsx: "automatic", jsxImportSource: "react" },
  build: {
    outDir: "plugins-dist",
    emptyOutDir: true,
    minify: "esbuild",
    target: "esnext",
    lib: {
      entry: here("./plugins/remote/main.jsx"),
      formats: ["es"],
      fileName: () => "remote.js",
    },
  },
});
