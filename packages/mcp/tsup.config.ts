import { defineConfig } from "tsup";
import path from "path";

const packagesDir = path.resolve(__dirname, "..");

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs"],
  dts: false,
  clean: true,
  target: "es2020",
  // Bundle everything except native addons
  noExternal: [/.*/],
  external: [
    "better-sqlite3-multiple-ciphers",
    "sqlite-better-trigram",
    "sqlite3-fts5-html",
    "sqlite-regex",
    "sodium-native"
  ],
  // Node.js platform
  platform: "node",
  shims: true,
  esbuildOptions(options) {
    options.resolveExtensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json"];
    // Map @notesnook packages to their source entry points
    options.alias = {
      "@notesnook/core": path.join(packagesDir, "core/src/index.ts"),
      "@notesnook/crypto": path.join(packagesDir, "crypto/src/index.ts"),
      "@notesnook/sodium": path.join(packagesDir, "sodium/src/node.ts"),
      "@notesnook/intl": path.join(packagesDir, "intl/src/index.ts"),
      "@notesnook/logger": path.join(packagesDir, "logger/src/index.ts"),
    };
  }
});
