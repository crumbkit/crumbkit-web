import { defineConfig } from "vitest/config";

// The tests run in Node with stand-ins for the browser: a fake fetch, a fake
// clock and storage areas that refuse every call.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    unstubGlobals: true,
    // A failed test is never retried (BASE-12).
    retry: 0,
  },
});
