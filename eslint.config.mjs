import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  // Flat config lints dot-folders, so build output must be ignored explicitly.
  { ignores: [".next/**", "out/**", "build/**", "coverage/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // Module boundaries (Megharaj's role guide §2.2): the domain layer stays pure so it runs in the browser too,
  // and the page never pulls in the AI client.
  {
    files: ["lib/verify/**", "lib/brief/**", "lib/rules/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["@/lib/llm", "@/lib/llm/*", "**/llm/*"], message: "Domain code must not call the AI." },
        { group: ["next", "next/*", "node:*", "@google/genai", "@/app/*"], message: "Domain code must stay pure (no server or framework APIs)." },
      ] }],
    },
  },
  {
    files: ["app/page.tsx", "app/layout.tsx"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["@/lib/llm", "@/lib/llm/*", "@google/genai"], message: "The browser must not import the AI client; call /api/review." },
        { group: ["@/lib/sharedRateLimit"], message: "Server only: it reads the Redis token." },
      ] }],
    },
  },
  {
    // Shared with the page, so they ship to the browser: keep server-only code out.
    files: ["lib/rateLimit.ts", "lib/mergeClient.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["@upstash/*", "@/lib/sharedRateLimit", "./sharedRateLimit"], message: "Imported by the page, so it ships to the browser; put Redis code in lib/sharedRateLimit.ts." },
      ] }],
    },
  },
];

export default config;
