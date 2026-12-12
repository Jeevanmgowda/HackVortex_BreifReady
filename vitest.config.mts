import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // e2e/ is Playwright's. .claude/ holds worktree copies of the repo; their tests would run twice and fail on mocks.
  test: {
    exclude: [...configDefaults.exclude, ".claude/**", "e2e/**"],
    // `npm run test:coverage`: line coverage of the shared logic in lib/ (target 90%, Megharaj's role guide).
    coverage: { provider: "v8", include: ["lib/**"], reporter: ["text-summary", "text"], thresholds: { lines: 90 } },
  },
});
