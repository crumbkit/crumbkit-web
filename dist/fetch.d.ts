import { FailureDocument } from "./document.ts";
import { type z } from "./zod.ts";
/** Why a request to the server failed, in terms a screen can word (APP-14). */
export type ApiFailure = 
/** The server refused the request, with its problem document when it sent one. */
{
    kind: "status";
    status: number;
    problem: FailureDocument | null;
}
/** Nothing answered, or the connection broke. */
 | {
    kind: "network";
}
/** No whole answer came within `ms` milliseconds. */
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
 * always `same-origin`, and a `deadline` in milliseconds.
 */
export type RequestOptions = Omit<RequestInit, "credentials"> & {
    deadline?: number;
};
/**
 * Sends a request to `path` on this origin and returns the answer parsed
 * with `schema`. It asks for JSON unless the caller's headers set `Accept`,
 * and gives up after `deadline` milliseconds, 10 seconds unless the caller
 * gives another. When the caller's own `signal` aborts the request, the
 * promise rejects with the signal's reason, so a query sees its cancel.
 * Every other failure rejects with an ApiError. A schema built by another
 * copy of zod is refused with a TypeError before anything is sent.
 */
export declare function request<T>(path: string, schema: z.ZodType<T>, options?: RequestOptions): Promise<T>;
