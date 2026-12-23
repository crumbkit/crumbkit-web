import { cpSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it, vi } from "vitest";
import { request } from "./fetch.ts";
import { isOwnSchema, z } from "./zod.ts";

// A second copy of zod, loaded from its own folder, stands in for an app
// that bundles two copies.
const copy = mkdtempSync(join(tmpdir(), "crumbkit-web-zod-"));
cpSync(dirname(realpathSync(createRequire(import.meta.url).resolve("zod/package.json"))), copy, {
  recursive: true,
});
const other: typeof import("zod") = await import(pathToFileURL(join(copy, "index.js")).href);

afterAll(() => {
  rmSync(copy, { recursive: true, force: true });
});

describe("@crumbkit/web/zod", () => {
  it("turns on jitless parsing before any schema is built", () => {
    expect(z.config().jitless).toBe(true);
  });

  it("knows every kind of schema its own copy builds", () => {
    const schemas = [
      z.string(),
      z.email(),
      z.number().int(),
      z.object({ a: z.string() }),
      z.array(z.string()),
      z.union([z.string(), z.number()]),
      z.discriminatedUnion("kind", [z.object({ kind: z.literal("a") })]),
      z.string().optional(),
      z.string().nullable(),
      z.string().catch(""),
      z.string().default(""),
      z.string().transform((text) => text.length),
      z.string().pipe(z.string()),
      z.record(z.string(), z.unknown()),
      z.enum(["a", "b"]),
      z.tuple([z.string()]),
      z.lazy(() => z.string()),
      z.iso.datetime(),
      z.stringbool(),
      z.unknown(),
    ];

    expect(schemas.filter((schema) => !isOwnSchema(schema))).toEqual([]);
  });

  it("tells a schema from another copy of zod apart", () => {
    expect(isOwnSchema(other.z.object({ a: other.z.string() }))).toBe(false);
  });

  it("makes request refuse a schema from another copy of zod before it sends anything", async () => {
    const send = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", send);

    await expect(request("/thing", other.z.object({}))).rejects.toThrow(TypeError);
    expect(send).not.toHaveBeenCalled();
  });
});
