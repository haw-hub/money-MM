import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({ test: { environment: "jsdom", globals: true, setupFiles: ["./tests/setup.ts"], exclude: ["**/node_modules/**", "tests/e2e/**"] }, resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } } });
