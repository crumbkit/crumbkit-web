import { FailureDocument } from "./document.js";
import { isOwnSchema } from "./zod.js";
export class ApiError extends Error {
    failure;
    constructor(failure, options) {
        super(`request failed: ${failure.kind}`, options);
        this.name = "ApiError";
        this.failure = failure;
    }
}
/** How long a request may take unless its caller says otherwise (BASE-26). */
const defaultDeadlineMs = 10_000;
/**
 * Sends a request to `path` on this origin and returns the answer parsed
 * with `schema`. It asks for JSON unless the caller's headers set `Accept`,
 * and gives up after `deadline` milliseconds, 10 seconds unless the caller
 * gives another. When the caller's own `signal` aborts the request, the
 * promise rejects with the signal's reason, so a query sees its cancel.
 * Every other failure rejects with an ApiError. A schema built by another
 * copy of zod is refused with a TypeError before anything is sent.
 */
export async function request(path, schema, options = {}) {
    if (!isOwnSchema(schema)) {
        throw new TypeError("request was given a schema from another copy of zod; build schemas with the z of @crumbkit/web/zod");
    }
    const { deadline = defaultDeadlineMs, signal, headers, ...rest } = options;
    const timeout = AbortSignal.timeout(deadline);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const sent = new Headers(headers);
    if (!sent.has("Accept")) {
        sent.set("Accept", "application/json");
    }
    /** Returns the error that a rejected fetch or read stands for. */
    const failed = (cause) => {
        if (signal?.aborted && !timeout.aborted) {
            return signal.reason;
        }
        if (timeout.aborted) {
            return new ApiError({ kind: "deadline", ms: deadline }, { cause });
        }
        return new ApiError({ kind: "network" }, { cause });
    };
    let response;
    try {
        response = await fetch(path, {
            ...rest,
            headers: sent,
            signal: combined,
            credentials: "same-origin",
        });
    }
    catch (cause) {
        throw failed(cause);
    }
    if (!response.ok) {
        throw new ApiError({
            kind: "status",
            status: response.status,
            problem: await problemOf(response),
        });
    }
    let body;
    try {
        body = await response.json();
    }
    catch (cause) {
        if (combined.aborted || !(cause instanceof SyntaxError)) {
            throw failed(cause);
        }
        throw new ApiError({ kind: "malformed", issues: "the body is not JSON" }, { cause });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
        throw new ApiError({ kind: "malformed", issues: parsed.error.message }, { cause: parsed.error });
    }
    return parsed.data;
}
/** Returns the problem document of a refusal, or null when its body holds none. */
async function problemOf(response) {
    try {
        const parsed = FailureDocument.safeParse(await response.json());
        return parsed.success ? parsed.data : null;
    }
    catch {
        return null;
    }
}
