import { FailureDocument } from "./document.ts";
import type { z } from "./zod.ts";

// The network owner (BASE-7): the one module that calls `fetch`, in one
// place, `send`. `send` sends the session cookie to this page's own origin
// and nowhere else, and throws an ApiError for a refusal, no answer and a
// passed deadline, because TanStack Query takes a thrown error as a query's
// or a mutation's failure (BASE-23). `request` reads a JSON answer through
// `send` and parses it with the caller's schema, so every value past it has
// the schema's type (BASE-21).

/** Why a request to the server failed, in terms a screen can word (APP-14). */
export type ApiFailure =
  /** The server refused the request, with its problem document when it sent one. */
  | { kind: "status"; status: number; problem: FailureDocument | null }
  /** Nothing answered, the connection broke, or the server answered with a redirect. */
  | { kind: "network" }
  /** No answer came within `ms` milliseconds. */
  | { kind: "deadline"; ms: number }
  /** The answer was not JSON, or did not match the schema. */
  | { kind: "malformed"; issues: string };

export class ApiError extends Error {
  readonly failure: ApiFailure;

  constructor(failure: ApiFailure, options?: ErrorOptions) {
    super(`request failed: ${failure.kind}`, options);
    this.name = "ApiError";
    this.failure = failure;
  }
}

/** How long a request may take unless its caller says otherwise (BASE-26). */
const defaultDeadlineMs = 10_000;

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

/** Returns `path` resolved against the page's own origin, or throws a TypeError when it would leave it. */
function ownUrl(path: string): string {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    throw new TypeError(
      "send takes a path that starts with one /, such as /api/things, and never a full URL",
    );
  }
  const own = location.origin;
  const url = new URL(path, own);
  if (url.origin !== own) {
    throw new TypeError("send takes only a path on this page's own origin");
  }
  return url.href;
}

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
export async function send(path: string, options: SendOptions = {}): Promise<Response> {
  const { deadline = defaultDeadlineMs, signal, ...rest } = options;
  if (deadline !== "none" && !(Number.isFinite(deadline) && deadline > 0)) {
    throw new RangeError(
      `a deadline is a positive number of milliseconds or "none", not ${deadline}`,
    );
  }
  const url = ownUrl(path);
  const timeout = deadline === "none" ? undefined : AbortSignal.timeout(deadline);
  const combined = timeout && signal ? AbortSignal.any([signal, timeout]) : (timeout ?? signal);

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      ...(combined === undefined || combined === null ? {} : { signal: combined }),
      credentials: "same-origin",
      redirect: "error",
    });
  } catch (cause) {
    throw failedSend(cause, signal, timeout, deadline);
  }
  if (!response.ok) {
    throw new ApiError({
      kind: "status",
      status: response.status,
      problem: await problemOf(response),
    });
  }
  return response;
}

/** Returns the error that a rejected fetch or body read stands for. */
function failedSend(
  cause: unknown,
  signal: AbortSignal | null | undefined,
  timeout: AbortSignal | undefined,
  deadline: number | "none",
): unknown {
  if (signal?.aborted && !timeout?.aborted) {
    return signal.reason;
  }
  if (timeout?.aborted && deadline !== "none") {
    return new ApiError({ kind: "deadline", ms: deadline }, { cause });
  }
  return new ApiError({ kind: "network" }, { cause });
}

/**
 * Sends a request through `send` and returns the answer's JSON body parsed
 * with `schema`. It asks for JSON unless the caller's headers set `Accept`.
 * A body that is not JSON or does not match the schema fails as
 * `malformed`, and a body cut off by the deadline fails as `deadline`.
 * Build `schema` with the `z` of `@crumbkit/web/zod`.
 */
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: SendOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  const response = await send(path, { ...options, headers });
  let body: unknown;
  try {
    body = await response.json();
  } catch (cause) {
    if (!(cause instanceof SyntaxError)) {
      const deadline = options.deadline ?? defaultDeadlineMs;
      const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
      if (options.signal?.aborted && !timedOut) {
        throw options.signal.reason;
      }
      throw timedOut && deadline !== "none"
        ? new ApiError({ kind: "deadline", ms: deadline }, { cause })
        : new ApiError({ kind: "network" }, { cause });
    }
    throw new ApiError({ kind: "malformed", issues: "the body is not JSON" }, { cause });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(
      { kind: "malformed", issues: parsed.error.message },
      { cause: parsed.error },
    );
  }
  return parsed.data;
}

/** Returns the problem document of a refusal, or null when its body holds none. */
async function problemOf(response: Response): Promise<FailureDocument | null> {
  try {
    const parsed = FailureDocument.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
