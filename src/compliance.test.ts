import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// CI's `standards` and `compliance` jobs pass GitHub's `needs` to trew's
// compliance.yml, whose `trew results from-jobs` gives each rule and case
// that a `[[job]]` of standards.toml judges that job's result.

const root = join(import.meta.dirname, "..");
const standards = readFileSync(join(root, "standards.toml"), "utf8");
const ci = readFileSync(join(root, ".github", "workflows", "ci.yml"), "utf8");

/** The ids that the `[[job]]` named `name` judges, or undefined when there is none. */
function judges(name: string): string[] | undefined {
  const entry = new RegExp(`\\[\\[job\\]\\]\\nname = "${name}"\\njudges = \\[([^\\]]*)\\]`).exec(
    standards,
  );
  return entry?.[1] === undefined
    ? undefined
    : [...entry[1].matchAll(/"([^"]+)"/g)].map((id) => id[1] ?? "");
}

/** The lines of the job `name` in ci.yml, up to the next job. */
function job(name: string): string {
  const start = ci.indexOf(`\n  ${name}:\n`);
  expect(start, `ci.yml has the job ${name}`).toBeGreaterThan(-1);
  const rest = ci.slice(start + 1);
  const end = rest.slice(1).search(/\n\n {2}[#a-z]/);
  return end === -1 ? rest : rest.slice(0, end + 1);
}

describe("the results of CI's jobs", () => {
  it("gives each rule that the lane checks, and the lane's case, the lane job's result", () => {
    expect(standards).toContain('schema = "trew/standards/v3"');
    expect(judges("lane")).toEqual([
      "typescript-standards/BASE-7",
      "typescript-standards/BASE-21",
      "gates/lane",
    ]);
  });

  it("gives REPO-12 the file-size job's result", () => {
    expect(judges("file-size")).toEqual(["repo-standards/REPO-12"]);
  });

  it("runs file-size on pull requests, in the merge queue and on main, at the index's commit", () => {
    const fileSize = job("file-size");
    expect(fileSize).toContain(
      "    if: github.event_name == 'pull_request' || github.event_name == 'merge_group' || github.ref == 'refs/heads/main'",
    );
    const commit = /^commit = "([0-9a-f]{40})"$/m.exec(
      readFileSync(join(root, "standards", "repo-standards.toml"), "utf8"),
    )?.[1];
    expect(commit).toMatch(/^[0-9a-f]{40}$/);
    expect(fileSize).toContain(
      `    uses: crumbkit/standards/.github/workflows/file-size.yml@${commit ?? ""}`,
    );
  });

  it("passes the lane's and file-size's results to trew from every run on main that is not a merge-queue run", () => {
    const compliance = job("compliance");

    expect(compliance).toContain("    needs: [lane, file-size]\n");
    expect(compliance).toContain("!cancelled()");
    expect(compliance).toContain("github.event_name != 'pull_request'");
    expect(compliance).toContain("github.event_name != 'merge_group'");
    expect(compliance).toContain("github.ref == 'refs/heads/main'");
    // GitHub's expression, which the test names as plain text.
    const needs = ["$", "{{ toJSON(needs) }}"].join("");
    expect(compliance).toContain(`      needs: ${needs}\n`);
    expect(compliance).not.toContain("results-artifact");
  });

  it("makes the required check `standards / compliance` wait for the lane and file-size on each pull request", () => {
    const standardsJob = job("standards");

    expect(standardsJob).toContain("    needs: [lane, file-size]\n");
    expect(standardsJob).toContain(
      "    if: >-\n      !cancelled()\n      && github.event_name == 'pull_request'\n    permissions:\n",
    );
    // GitHub's expression, which the test names as plain text.
    const needs = ["$", "{{ toJSON(needs) }}"].join("");
    expect(standardsJob).toContain(`      needs: ${needs}\n      gate: true`);
  });

  it("keeps no job or script of its own that writes a results file", () => {
    expect(ci).not.toContain("compliance-results");
    expect(ci).not.toContain("\n  results:\n");
    expect(existsSync(join(root, "scripts", "compliance-results.sh"))).toBe(false);
  });
});
