import { defineConfig } from "vite";

export default defineConfig({
  json: {
    // the dictionaries are only ever used as a whole default export, so emit each as a single
    // JSON.parse("...") rather than one export per key — keeps the lazy chunks small and fast to parse
    namedExports: false,
    stringify: true,
  },
});
