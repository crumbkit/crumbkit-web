import { z } from "zod";

// zod compiles fast parsers with `new Function` when the page allows it, and
// its probe for that permission breaks a Content-Security-Policy without
// 'unsafe-eval' (EMB-6). Every module that builds a schema imports zod from
// here, so the setting applies before any schema is built.
z.config({ jitless: true });

/** Every constructor this copy of zod builds schemas with. */
const constructors: ReadonlySet<unknown> = new Set(Object.values(z));

/**
 * Returns true when this copy of zod built `schema`. A schema from a second
 * copy, such as one an app bundles beside the copy this package imports,
 * returns false, and `request` refuses it, so an app's own tests find the
 * second copy.
 */
export function isOwnSchema(schema: z.ZodType): boolean {
  return constructors.has(schema._zod.constr);
}

export { z };
