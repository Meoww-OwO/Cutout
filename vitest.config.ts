import { defineConfig } from "vitest/config";

const coverage = { provider: "istanbul" as const, include: ["{app,studio,core,browser,entry}/**/*.{ts,tsx}"], reporter: ["text" as const, "json" as const], thresholds: { 100: true } };

export default defineConfig({ test: { include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"], coverage } });
