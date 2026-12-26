import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "./zod.ts";

// What a consumer installs from a git tag: the package's manifest and the
// built files in dist/.

const root = join(import.meta.dirname, "..");

const Manifest = z.object({
  scripts: z.record(z.string(), z.string()),
  sideEffects: z.array(z.string()),
  exports: z.record(z.string(), z.object({ types: z.string(), default: z.string() })),
  dependencies: z.record(z.string(), z.string()).optional(),
  peerDependencies: z.record(z.string(), z.string()),
  devDependencies: z.record(z.string(), z.string()),
});

const manifest = Manifest.parse(JSON.parse(readFileSync(join(root, "package.json"), "utf8")));

describe("the installed package", () => {
  it("runs no script when a consumer installs it", () => {
    const lifecycle = ["preinstall", "install", "postinstall", "prepare", "prepack", "postpack"];

    expect(Object.keys(manifest.scripts).filter((name) => lifecycle.includes(name))).toEqual([]);
  });

  it("brings no copy of zod or TanStack Query of its own", () => {
    expect(manifest.dependencies).toBeUndefined();
    expect(Object.keys(manifest.peerDependencies).sort()).toEqual(["@tanstack/react-query", "zod"]);
  });

  it("names only the zod subpath as having side effects", () => {
    expect(manifest.sideEffects).toEqual(["./dist/zod.js"]);
  });

  it("offers each subpath, with its built file and declarations", () => {
    expect(Object.keys(manifest.exports)).toEqual([
      "./zod",
      "./fetch",
      "./failure",
      "./query",
      "./clock",
      "./clipboard",
      "./storage",
    ]);
    for (const [subpath, entry] of Object.entries(manifest.exports)) {
      const name = subpath.slice(2);
      expect(entry).toEqual({ types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` });
    }
  });

  it("ships no schema that kubb generates, and brings neither kubb nor @crumbkit/ui", () => {
    const built = readdirSync(join(root, "dist"), { recursive: true, encoding: "utf8" });

    expect(built.filter((name) => name.startsWith("api") || name.includes("Schema"))).toEqual([]);
    expect(
      built.filter((name) => readFileSync(join(root, "dist", name), "utf8").includes("generated")),
    ).toEqual([]);
    for (const name of ["@crumbkit/ui", "kubb"]) {
      expect(Object.keys(manifest.devDependencies)).toContain(name);
      expect(Object.keys(manifest.peerDependencies)).not.toContain(name);
    }
  });

  it("imports zod in its built files only by its bare name, so the consumer's one copy is used", () => {
    const built = readdirSync(join(root, "dist")).filter((name) => name.endsWith(".js"));
    const zodImports = built.flatMap((name) =>
      [...readFileSync(join(root, "dist", name), "utf8").matchAll(/from "([^"]*zod[^"]*)"/g)].map(
        (match) => match[1],
      ),
    );

    expect(new Set(zodImports)).toEqual(new Set(["zod", "./zod.js"]));
  });
});
