import { beforeEach, describe, expect, it, vi } from "vitest";
import { store } from "./storage.ts";
import { z } from "./zod.ts";

/** A storage area that keeps values in a map, as a browser does. */
function area(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

/** A storage area that refuses every call, as a private window or a sandboxed frame may. */
function refusing(): Storage {
  const refuse = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  return {
    length: 0,
    clear: refuse,
    getItem: refuse,
    key: refuse,
    removeItem: refuse,
    setItem: refuse,
  };
}

const View = z.object({ v: z.literal(1), hidden: z.array(z.string()) });

let local: Storage;
let session: Storage;

beforeEach(() => {
  local = area();
  session = area();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", session);
});

describe("store", () => {
  it("writes a value as JSON under its key and reads it back through its schema", () => {
    const view = store("shelf.view", View, "local");

    expect(view.write({ v: 1, hidden: ["fail"] })).toBe(true);

    expect(local.getItem("shelf.view")).toBe('{"v":1,"hidden":["fail"]}');
    expect(view.read()).toEqual({ v: 1, hidden: ["fail"] });
  });

  it("keeps a session value in sessionStorage", () => {
    store("shelf.token", z.string(), "session").write("one");

    expect(session.getItem("shelf.token")).toBe('"one"');
    expect(local.getItem("shelf.token")).toBeNull();
  });

  it("reads nothing when the key holds no value or one that fails the schema", () => {
    local.setItem("shelf.broken", '{"v":2}');

    expect(store("shelf.missing", View, "local").read()).toBeUndefined();
    expect(store("shelf.broken", View, "local").read()).toBeUndefined();
  });

  it("reads a value stored as bare text, as an app may have stored it before", () => {
    session.setItem("shelf.token", "plain-token");

    expect(store("shelf.token", z.string(), "session").read()).toBe("plain-token");
  });

  it("removes the value", () => {
    const theme = store("shelf.theme", z.enum(["light", "dark"]), "local");
    theme.write("dark");

    theme.remove();

    expect(theme.read()).toBeUndefined();
    expect(local.getItem("shelf.theme")).toBeNull();
  });

  it("keeps the value in memory for the visit when the browser refuses storage", () => {
    vi.stubGlobal("localStorage", refusing());
    const theme = store("shelf.theme.refused", z.enum(["light", "dark"]), "local");

    expect(theme.read()).toBeUndefined();
    expect(theme.write("dark")).toBe(false);
    expect(theme.read()).toBe("dark");

    theme.remove();

    expect(theme.read()).toBeUndefined();
  });

  it("keeps the value in memory when the page cannot reach storage at all", () => {
    vi.stubGlobal("sessionStorage", undefined);
    const token = store("shelf.token.unreachable", z.string(), "session");

    expect(token.write("one")).toBe(false);
    expect(token.read()).toBe("one");
  });

  it("reads storage again once a later write is kept", () => {
    const failing = refusing();
    vi.stubGlobal("localStorage", failing);
    const theme = store("shelf.theme.later", z.enum(["light", "dark"]), "local");
    theme.write("dark");

    vi.stubGlobal("localStorage", local);
    theme.write("light");

    expect(theme.read()).toBe("light");
    expect(local.getItem("shelf.theme.later")).toBe('"light"');
  });
});
