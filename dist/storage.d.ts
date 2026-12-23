import type { z } from "./zod.ts";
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
/**
 * Returns the value under `key` in `area`, read through `schema`. A value
 * is stored as JSON. A value stored as bare text, as an app may have stored
 * it before it used this module, is read as that text when the JSON reading
 * fails the schema.
 */
export declare function store<T>(key: string, schema: z.ZodType<T>, area: Area): Stored<T>;
