import { z } from "zod";
/**
 * Returns true when this copy of zod built `schema`. A schema from a second
 * copy, such as one an app bundles beside the copy this package imports,
 * returns false, and `request` refuses it, so an app's own tests find the
 * second copy.
 */
export declare function isOwnSchema(schema: z.ZodType): boolean;
export { z };
