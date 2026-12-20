import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build` genera un único dist/index.html con todo incrustado
// (JS, CSS y modelos 3D), igual que la versión original.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {
    assetsInlineLimit: Infinity,
  },
});
