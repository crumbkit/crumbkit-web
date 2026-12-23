import { describe, expect, it } from "vitest";
import { ApiError } from "./fetch.ts";
import { makeQueryClient } from "./query.ts";

/** The client's retry rule, as TanStack Query calls it. */
function retryOf(): (failureCount: number, error: Error) => boolean {
  const retry = makeQueryClient().getDefaultOptions().queries?.retry;
  if (typeof retry !== "function") {
    throw new Error("the retry default is not a function");
  }
  return retry;
}

describe("makeQueryClient", () => {
  it("keeps an answer fresh for 30 seconds", () => {
    expect(makeQueryClient().getDefaultOptions().queries?.staleTime).toBe(30_000);
  });

  it("retries a network failure at most twice", () => {
    const retry = retryOf();
    const network = new ApiError({ kind: "network" });

    expect([0, 1, 2].map((count) => retry(count, network))).toEqual([true, true, false]);
  });

  it("never retries a refusal, a malformed answer, a deadline or an unknown error", () => {
    const retry = retryOf();
    const errors = [
      new ApiError({ kind: "status", status: 500, problem: null }),
      new ApiError({ kind: "malformed", issues: "x" }),
      new ApiError({ kind: "deadline", ms: 10_000 }),
      new Error("other"),
    ];

    expect(errors.map((error) => retry(0, error))).toEqual([false, false, false, false]);
  });
});
