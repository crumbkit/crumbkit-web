import type { z } from "./zod.ts";

// The storage owner (BASE-7): the one module that reads or writes the
// browser's storage. An app names each of its keys with `store`, and keeps
// its own keys and migrations.

/** Where a value lives: `local` lasts across visits, and `session` until the tab closes. */
export type Area = "local" | "session";

/** A typed value under one key. */
export type Stored<T> = {
  /** Returns the value, or undefined when none is kept or the kept one fails its schema. */
  read: () => T | undefined;
  /**
   * Keeps `value`, and returns true when the browser kept it. When the
   * browser refuses, the value is kept in memory until the page reloads,
   * and this returns false.
   */
  write: (value: T) => boolean;
  /** Forgets the value. */
  remove: () => void;
};

/** The values the browser refused to keep, by area and key, which last until the page reloads. */
const memory: Record<Area, Map<string, string>> = { local: new Map(), session: new Map() };

/** Returns the browser's storage for `area`. It throws when the page may not reach it. */
function storage(area: Area): Storage {
  const found: Storage | undefined = area === "local" ? localStorage : sessionStorage;
  if (found === undefined) {
    throw new TypeError(`this page has no ${area} storage`);
  }
  return found;
}

/**
 * Returns the value under `key` in `area`, read through `schema`. A value
 * is stored as JSON. A value stored as bare text, as an app may have stored
 * it before it used this module, is read as that text when the JSON reading
 * fails the schema.
 */
export function store<T>(key: string, schema: z.ZodType<T>, area: Area): Stored<T> {
  const decode = (text: string): T | undefined => {
    try {
      const parsed = schema.safeParse(JSON.parse(text));
      if (parsed.success) {
        return parsed.data;
      }
    } catch {
      // The text is not JSON, so it is read as bare text below.
    }
    const bare = schema.safeParse(text);
    return bare.success ? bare.data : undefined;
  };

  return {
    read: () => {
      let text = memory[area].get(key) ?? null;
      if (text === null) {
        try {
          text = storage(area).getItem(key);
        } catch {
          text = null;
        }
      }
      return text === null ? undefined : decode(text);
    },
    write: (value) => {
      const text = JSON.stringify(value);
      try {
        storage(area).setItem(key, text);
        memory[area].delete(key);
        return true;
      } catch {
        memory[area].set(key, text);
        return false;
      }
    },
    remove: () => {
      memory[area].delete(key);
      try {
        storage(area).removeItem(key);
      } catch {
        // Nothing was kept.
      }
    },
  };
}
