import { playwright } from "@vitest/browser-playwright";
import { createInstrumenter } from "@vitest/istanbul-lib-instrument";
import { defineConfig } from "vitest/config";

const provider = playwright({ launchOptions: { executablePath: process.env.CHROMIUM_PATH } });
const node = { test: { name: "node", include: ["tests/{unit,fault}/**/*.test.ts"] } };
const optimizeDeps = { include: ["react-dom", "@animate-ui/react/primitives/effects/highlight", "@animate-ui/react/primitives/texts/sliding-number"] };
const chromium = { optimizeDeps, test: { name: "browser", include: ["tests/browser/**/*.test.{ts,tsx}"], browser: { enabled: true, headless: true, provider, instances: [{ browser: "chromium" as const }] } } };
const coverage = { provider: "istanbul" as const, include: ["{app,studio,core,browser,entry}/**/*.{ts,tsx}"], reporter: ["text" as const, "json" as const], thresholds: { 100: true }, instrumenter: (options: object) => createInstrumenter({ ...options, mcdc: true, compact: false, produceSourceMap: true, esModules: true }) };

export default defineConfig({ test: { projects: [node, chromium], coverage, testTimeout: 30000 } });
