import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "./zod.ts";

// scripts/compliance-results.sh turns the result of CI's `lane` job into
// the results file that the `compliance` job reports with.

const script = join(import.meta.dirname, "..", "scripts", "compliance-results.sh");

const Results = z.object({
  schema: z.literal("trew/results/v1"),
  rules: z.array(z.object({ id: z.string(), result: z.string() })),
});

function run(...args: string[]) {
  return spawnSync("sh", [script, ...args], { encoding: "utf8" });
}

describe("scripts/compliance-results.sh", () => {
  it("gives each rule that the lane checks, and the lane's case, the lane job's result", () => {
    const { status, stdout } = run("lane=success");

    expect(status).toBe(0);
    expect(Results.parse(JSON.parse(stdout)).rules).toEqual([
      { id: "typescript-standards/BASE-7", result: "pass" },
      { id: "typescript-standards/BASE-21", result: "pass" },
      { id: "gates/lane", result: "pass" },
    ]);
  });

  it("fails each of them when the lane job failed", () => {
    const { stdout } = run("lane=failure");

    expect(Results.parse(JSON.parse(stdout)).rules.map((rule) => rule.result)).toEqual([
      "fail",
      "fail",
      "fail",
    ]);
  });

  it("refuses a missing result and prints nothing", () => {
    const { status, stdout } = run();

    expect(status).toBe(2);
    expect(stdout).toBe("");
  });
});
