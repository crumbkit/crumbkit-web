import { FailureDocument } from "./document.ts";
import type { z } from "./zod.ts";
/** Why a request to the server failed, in terms a screen can word (APP-14). */
export type ApiFailure = 
/** The server refused the request, with its problem document when it sent one. */
{
    kind: "status";
    status: number;
    problem: FailureDocument | null;
}
/** Nothing answered, the connection broke, or the server answered with a redirect. */
 | {
    kind: "network";
}
/** No answer came within `ms` milliseconds. */
 | {
    kind: "deadline";
    ms: number;
}
/** The answer was not JSON, or did not match the schema. */
 | {
    kind: "malformed";
    issues: string;
};
export declare class ApiError extends Error {
    readonly failure: ApiFailure;
    constructor(failure: ApiFailure, options?: ErrorOptions);
}
/**
 * The options of a request: those of `fetch`, less `credentials`, which is
 * always `same-origin`, and `redirect`, which is always `error`. `deadline`
 * is how many milliseconds the request may take, 10 seconds unless the
 * caller gives another, or `"none"` for a request that lasts as long as the
 * caller's `signal` lets it, such as a stream.
 */
export type SendOptions = Omit<RequestInit, "credentials" | "redirect"> & {
    deadline?: number | "none";
};
/**
 * Sends a request to `path` on this page's own origin and returns the
 * Response of a successful (2xx) answer, whose body the caller reads: text,
 * bytes, a stream, JSON, or nothing.
 *
 * - `path` starts with one `/`. A full URL, a path that starts with `//` or
 *   `/\`, and any path that would resolve to another origin are refused
 *   with a TypeError before anything is sent.
 * - Credentials are `same-origin`, and a redirect is never followed: the
 *   browser rejects it, and it fails as `network`.
 * - A refused status fails as `status`, with the parsed problem document or
 *   null, nothing answering fails as `network`, and a passed deadline fails
 *   as `deadline`. When the caller's own `signal` aborts the request, the
 *   promise rejects with the signal's reason, so a query sees its cancel.
 * - The deadline also covers the body. When reading the body fails part-way,
 *   the read rejects with the deadline's TimeoutError, the caller's abort
 *   reason, or a TypeError when the connection broke, and no ApiError.
 */
export declare function send(path: string, options?: SendOptions): Promise<Response>;
/**
 * Sends a request through `send` and returns the answer's JSON body parsed
 * with `schema`. It asks for JSON unless the caller's headers set `Accept`.
 * A body that is not JSON or does not match the schema fails as
 * `malformed`, and a body cut off by the deadline fails as `deadline`.
 * Build `schema` with the `z` of `@crumbkit/web/zod`.
 */
export declare function request<T>(path: string, schema: z.ZodType<T>, options?: SendOptions): Promise<T>;
