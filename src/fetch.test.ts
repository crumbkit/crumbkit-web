import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type ApiFailure, request, send } from "./fetch.ts";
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

/** The page's own origin in every test. */
const origin = "https://app.test";

beforeEach(() => {
  vi.stubGlobal("location", { origin });
});

describe("request", () => {
  it("returns the answer parsed with the schema", async () => {
    answering(async () => Response.json({ name: "shelf", extra: 1 }));

    await expect(request("/things/1", Thing)).resolves.toEqual({ name: "shelf" });
  });

  it("sends same-origin credentials and asks for JSON", async () => {
    const stand = answering(async () => Response.json({ name: "shelf" }));

    await request("/things/1", Thing, { method: "POST", body: "{}" });

    const [path, init] = stand.mock.calls[0] ?? [];
    expect(path).toBe(`${origin}/things/1`);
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

describe("send", () => {
  it("returns a text answer for the caller to read", async () => {
    answering(
      async () => new Response("<p>Hello</p>", { headers: { "Content-Type": "text/html" } }),
    );

    const response = await send("/page");

    await expect(response.text()).resolves.toBe("<p>Hello</p>");
  });

  it("returns the raw response, with its status and headers", async () => {
    answering(async () => new Response("{}", { status: 201, headers: { Location: "/things/2" } }));

    const response = await send("/things", { method: "POST", body: "{}" });

    expect(response.status).toBe(201);
    expect(response.headers.get("Location")).toBe("/things/2");
  });

  it("returns a stream with no deadline when the caller sets the deadline to none", async () => {
    const stand = answering(async () => new Response(new Blob(['{"line":1}\n']).stream()));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    const response = await send("/runs", { method: "POST", deadline: "none" });

    expect(timeout).not.toHaveBeenCalled();
    expect(stand.mock.calls[0]?.[1].signal).toBeUndefined();
    expect(response.body).toBeInstanceOf(ReadableStream);
  });

  it("returns a PNG that the caller reads as bytes", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    answering(async () => new Response(png, { headers: { "Content-Type": "image/png" } }));

    const response = await send("/pictures/1");

    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(png);
  });

  it("returns a 204 answer with no body", async () => {
    answering(async () => new Response(null, { status: 204 }));

    const response = await send("/runs/1/cancel", { method: "POST" });

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
  });

  it("sends the same credentials as request, and refuses every redirect", async () => {
    const stand = answering(async () => new Response(null, { status: 204 }));

    await send("/things/1");

    expect(stand.mock.calls[0]?.[1].credentials).toBe("same-origin");
    expect(stand.mock.calls[0]?.[1].redirect).toBe("error");
  });

  it("gives the same failures as request for a refusal, no answer and a passed deadline", async () => {
    answering(async () => Response.json({ code: "shelf::gone" }, { status: 410 }));
    await expect(failureOf(send("/things/1"))).resolves.toEqual({
      kind: "status",
      status: 410,
      problem: { code: "shelf::gone" },
    });

    answering(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(failureOf(send("/things/1"))).resolves.toEqual({ kind: "network" });

    answering(never);
    await expect(failureOf(send("/things/1", { deadline: 5 }))).resolves.toEqual({
      kind: "deadline",
      ms: 5,
    });
  });

  it("lets the caller lengthen the deadline", async () => {
    answering(async () => new Response(null, { status: 204 }));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    await send("/exports", { deadline: 60_000 });

    expect(timeout).toHaveBeenCalledWith(60_000);
  });

  it.each([
    ["a full URL", "https://elsewhere.test/things"],
    ["a URL of the same origin written in full", "https://app.test/things"],
    ["a path starting with //", "//elsewhere.test/things"],
    ["a path starting with a backslash after the slash", "/\\elsewhere.test/things"],
    ["a path that becomes // once tabs and newlines are dropped", "/\t/elsewhere.test/things"],
    ["a path with no leading slash", "things/1"],
    ["an empty path", ""],
  ])("refuses %s before it sends anything", async (_name, path) => {
    const stand = answering(async () => new Response(null, { status: 204 }));

    await expect(send(path)).rejects.toThrow(TypeError);
    expect(stand).not.toHaveBeenCalled();
  });

  it.each([0, -1, Number.POSITIVE_INFINITY, Number.NaN])(
    "refuses a deadline of %s ms before it sends anything",
    async (deadline) => {
      const stand = answering(async () => new Response(null, { status: 204 }));

      await expect(send("/things/1", { deadline })).rejects.toThrow(RangeError);
      expect(stand).not.toHaveBeenCalled();
    },
  );

  it("sends the path resolved against the page's own origin", async () => {
    const stand = answering(async () => new Response(null, { status: 204 }));

    await send("/things/1?view=all");

    expect(stand.mock.calls[0]?.[0]).toBe(`${origin}/things/1?view=all`);
  });
});
