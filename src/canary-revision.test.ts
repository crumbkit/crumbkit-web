import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

// scripts/canary-revision.sh names the crumbkit commit that the canary
// workflow tests FailureDocument against: crumbkit's newest release tag or
// its main branch. These tests run it with a stand-in `git` first on PATH
// that prints set refs, so nothing reaches the network.

const script = join(import.meta.dirname, "..", "scripts", "canary-revision.sh");
const url = "https://example.invalid/owner/repo";

/**
 * What the stand-in `git ls-remote --tags` prints: an annotated tag, whose
 * peeled line names its commit, lightweight tags, and a pre-release tag
 * newer than every release.
 */
const tags = [
  "1111111111111111111111111111111111111111\trefs/tags/v0.9.0",
  "2222222222222222222222222222222222222222\trefs/tags/v0.10.0",
  "3333333333333333333333333333333333333333\trefs/tags/v0.10.0^{}",
  "4444444444444444444444444444444444444444\trefs/tags/v0.2.0",
  "5555555555555555555555555555555555555555\trefs/tags/v0.11.0-rc.1",
  "",
].join("\n");

/** What the stand-in `git ls-remote <url> refs/heads/main` prints. */
const main = "6666666666666666666666666666666666666666\trefs/heads/main\n";

const scratches: string[] = [];

afterEach(() => {
  for (const scratch of scratches.splice(0)) {
    rmSync(scratch, { recursive: true, force: true });
  }
});

/** Runs the script for `revision` with a stand-in `git` that prints `tagRefs` or `main`. */
function run(revision: string, tagRefs = tags) {
  const scratch = mkdtempSync(join(tmpdir(), "canary-revision-"));
  scratches.push(scratch);
  const bin = join(scratch, "bin");
  mkdirSync(bin);
  writeFileSync(join(scratch, "tags"), tagRefs);
  writeFileSync(join(scratch, "main"), main);
  const git = join(bin, "git");
  writeFileSync(
    git,
    [
      "#!/bin/sh",
      'case "$*" in',
      `  'ls-remote --tags ${url}') cat '${scratch}/tags' ;;`,
      `  'ls-remote ${url} refs/heads/main') cat '${scratch}/main' ;;`,
      '  *) echo "unexpected git $*" >&2; exit 1 ;;',
      "esac",
      "",
    ].join("\n"),
  );
  chmodSync(git, 0o755);

  return spawnSync("sh", [script, url, revision], {
    encoding: "utf8",
    env: { PATH: `${bin}:/usr/bin:/bin` },
  });
}

describe("scripts/canary-revision.sh", () => {
  it("gives the commit of the newest release tag for release", () => {
    const { status, stdout } = run("release");

    expect(status).toBe(0);
    expect(stdout).toBe("version=v0.10.0\ncommit=3333333333333333333333333333333333333333\n");
  });

  it("gives the commit that main names for main", () => {
    const { status, stdout } = run("main");

    expect(status).toBe(0);
    expect(stdout).toBe("version=main\ncommit=6666666666666666666666666666666666666666\n");
  });

  it("fails and prints nothing when the producer has only pre-release tags", () => {
    const { status, stdout, stderr } = run(
      "release",
      "5555555555555555555555555555555555555555\trefs/tags/v0.11.0-rc.1\n",
    );

    expect(status).toBe(1);
    expect(stdout).toBe("");
    expect(stderr).toContain("found no release commit");
  });

  it("refuses a revision that is neither release nor main", () => {
    const { status, stdout, stderr } = run("v0.10.0");

    expect(status).toBe(2);
    expect(stdout).toBe("");
    expect(stderr).toContain("the revision is release or main, not v0.10.0");
  });

  it("gives the commit of a lightweight tag when the newest release tag has no peeled line", () => {
    const { status, stdout } = run(
      "release",
      `${tags}7777777777777777777777777777777777777777\trefs/tags/v0.12.0\n`,
    );

    expect(status).toBe(0);
    expect(stdout).toBe("version=v0.12.0\ncommit=7777777777777777777777777777777777777777\n");
  });
});
