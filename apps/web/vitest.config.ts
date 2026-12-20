import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@ginga/contracts": path.resolve(__dirname, "../../packages/contracts/src/index.ts"),
      "@ginga/domain": path.resolve(__dirname, "../../packages/domain/src/index.ts"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: [
      "./tests/**/*.test.{ts,tsx}",
      "../../packages/domain/tests/**/*.test.ts",
    ],
  },
});
