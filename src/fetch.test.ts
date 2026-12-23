import { describe, expect, it, vi } from "vitest";
import { ApiError, type ApiFailure, request } from "./fetch.ts";
import { z } from "./zod.ts";

const Thing = z.object({ name: z.string() });

/** Replaces the browser's fetch with `answer` for one test, and returns the stand-in. */
function answering(answer: (input: string, init: RequestInit) => Promise<Response>) {
  const stand = vi.fn(answer);
  vi.stubGlobal("fetch", stand);
  return stand;
}

/** Returns the failure that `promise` rejects with, or throws when it does not reject with an ApiError. */
async function failureOf(promise: Promise<unknown>): Promise<ApiFailure> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) {
      return error.failure;
    }
    throw error;
  }
  throw new Error("the request did not fail");
}

/** An answer that never comes, and rejects with the signal's reason once the request is aborted. */
function never(_input: string, init: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });
}

describe("request", () => {
  it("returns the answer parsed with the schema", async () => {
    answering(async () => Response.json({ name: "shelf", extra: 1 }));

    await expect(request("/things/1", Thing)).resolves.toEqual({ name: "shelf" });
  });

  it("sends same-origin credentials and asks for JSON", async () => {
    const stand = answering(async () => Response.json({ name: "shelf" }));

    await request("/things/1", Thing, { method: "POST", body: "{}" });

    const [path, init] = stand.mock.calls[0] ?? [];
    expect(path).toBe("/things/1");
    expect(init?.credentials).toBe("same-origin");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
  });

  it("keeps the caller's headers, such as a bearer token", async () => {
    const stand = answering(async () => Response.json({ name: "shelf" }));

    await request("/things/1", Thing, {
      headers: { Authorization: "Bearer one", Accept: "application/x-ndjson" },
    });

    const headers = new Headers(stand.mock.calls[0]?.[1].headers);
    expect(headers.get("Authorization")).toBe("Bearer one");
    expect(headers.get("Accept")).toBe("application/x-ndjson");
  });

  it("fails with the status and the parsed problem document of a refusal", async () => {
    answering(async () =>
      Response.json(
        {
          type: "about:blank",
          title: "Not found",
          status: 404,
          code: "shelf::book::missing",
          recovery: { kind: "hint", text: "List the books first." },
        },
        { status: 404, headers: { "Content-Type": "application/problem+json" } },
      ),
    );

    await expect(failureOf(request("/things/1", Thing))).resolves.toEqual({
      kind: "status",
      status: 404,
      problem: {
        type: "about:blank",
        title: "Not found",
        status: 404,
        code: "shelf::book::missing",
        recovery: { kind: "hint", text: "List the books first." },
      },
    });
  });

  it("gives a refusal whose body is no problem document a null problem", async () => {
    answering(async () => new Response("<h1>Bad gateway</h1>", { status: 502 }));

    await expect(failureOf(request("/things/1", Thing))).resolves.toEqual({
      kind: "status",
      status: 502,
      problem: null,
    });
  });

  it("fails as network when nothing answers", async () => {
    answering(async () => {
      throw new TypeError("Failed to fetch");
    });

    await expect(failureOf(request("/things/1", Thing))).resolves.toEqual({ kind: "network" });
  });

  it("fails as malformed when the body is not JSON", async () => {
    answering(async () => new Response("not json"));

    const failure = await failureOf(request("/things/1", Thing));

    expect(failure).toEqual({ kind: "malformed", issues: "the body is not JSON" });
  });

  it("fails as malformed when the body does not match the schema", async () => {
    answering(async () => Response.json({ name: 7 }));

    const failure = await failureOf(request("/things/1", Thing));

    expect(failure.kind).toBe("malformed");
  });

  it("gives up as deadline after the caller's deadline", async () => {
    answering(never);

    await expect(failureOf(request("/things/1", Thing, { deadline: 5 }))).resolves.toEqual({
      kind: "deadline",
      ms: 5,
    });
  });

  it("waits 10 seconds by default", async () => {
    const stand = answering(async () => Response.json({ name: "shelf" }));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    await request("/things/1", Thing);

    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(stand.mock.calls[0]?.[1].signal).toBeInstanceOf(AbortSignal);
  });

  it("passes the caller's own abort through unchanged, so a query sees its cancel", async () => {
    answering(never);
    const controller = new AbortController();
    const reason = new Error("cancelled by the caller");

    const pending = request("/things/1", Thing, { signal: controller.signal });
    controller.abort(reason);

    await expect(pending).rejects.toBe(reason);
  });
});
