import { describe, expect, it } from "vitest";
import { describeFailure, FailureDocument } from "./failure.ts";
import { ApiError } from "./fetch.ts";

describe("FailureDocument", () => {
  it("reads crumbkit's failure document with its recoveries", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::missing",
      message: "no book has the id 7",
      cause: "the shelf holds 3 books",
      recovery: { kind: "run", call: "shelf list" },
      alternatives: [{ kind: "retry" }, { kind: "terminal", call: "shelf repair" }],
      labels: [{ offset: 0, length: 4, line: 1, column: 1 }],
      fields: { id: 7 },
    });

    expect(parsed.recovery).toEqual({ kind: "run", call: "shelf list" });
    expect(parsed.alternatives).toHaveLength(2);
    expect(parsed.labels?.[0]?.line).toBe(1);
  });

  it("drops a recovery or an alternative of a kind it does not know, so a newer tool's failure still reads", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::missing",
      recovery: { kind: "teleport" },
      alternatives: [{ kind: "teleport" }, { kind: "hint", text: "Look again." }],
    });

    expect(parsed.recovery).toBeUndefined();
    expect(parsed.alternatives).toEqual([{ kind: "hint", text: "Look again." }]);
  });

  it("drops a related diagnostic that it cannot read and keeps the others", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::missing",
      related: [
        { message: "the shelf was opened here", severity: "fatal" },
        { message: "the book is missing", severity: "error" },
      ],
    });

    expect(parsed.related).toEqual([{ message: "the book is missing", severity: "error" }]);
  });

  it("drops a nested related diagnostic that it cannot read and keeps the one that holds it", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::missing",
      related: [
        {
          message: "the shelf was opened here",
          severity: "advice",
          related: [
            { message: "and locked here", severity: "fatal" },
            { message: "and closed here", severity: "warning" },
          ],
        },
      ],
    });

    expect(parsed.related).toEqual([
      {
        message: "the shelf was opened here",
        severity: "advice",
        related: [{ message: "and closed here", severity: "warning" }],
      },
    ]);
  });

  it("drops a field of a related diagnostic that it cannot read and keeps the diagnostic", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::missing",
      related: [
        {
          message: "the shelf was opened here",
          severity: "advice",
          code: 5,
          cause: false,
          help: [],
          url: {},
          labels: [
            { offset: 0, length: 4 },
            { offset: -1, length: 4 },
          ],
          related: "none",
        },
      ],
    });

    expect(parsed.related).toEqual([{ message: "the shelf was opened here", severity: "advice" }]);
  });

  it("reads a problem document whose extension members crumbkit's fields would not allow", () => {
    const parsed = FailureDocument.safeParse({
      code: "users::email::taken",
      detail: "That email is taken.",
      schema: 1,
      key: 2,
      index: "users_email_key",
      sentence: false,
      url: { href: "https://example.test" },
      causes: "one cause",
    });

    expect(parsed.success && parsed.data).toEqual({
      code: "users::email::taken",
      detail: "That email is taken.",
    });
  });

  it("keeps an after step's repair when its next step is of a kind it does not know", () => {
    const parsed = FailureDocument.parse({
      code: "shelf::book::locked",
      // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
      recovery: { kind: "after", repair: "Close the other shelf.", then: { kind: "teleport" } },
    });

    expect(parsed.recovery).toEqual({ kind: "after", repair: "Close the other shelf." });
  });

  it("reads an RFC 9457 problem document that carries a code", () => {
    const parsed = FailureDocument.parse({
      type: "about:blank",
      title: "Too many requests",
      status: 429,
      detail: "Wait a minute.",
      code: "shelf::rate::limited",
    });

    expect(parsed).toEqual({
      type: "about:blank",
      title: "Too many requests",
      status: 429,
      detail: "Wait a minute.",
      code: "shelf::rate::limited",
    });
  });
});

describe("describeFailure", () => {
  it("words an error it does not know without showing its message", () => {
    expect(describeFailure(new Error("secret internals"))).toBe(
      "Something went wrong. Reload the page to try again.",
    );
  });

  it("words each kind of failed request", () => {
    expect(describeFailure(new ApiError({ kind: "network" }))).toBe(
      "The server did not answer. Check your connection, then try again.",
    );
    expect(describeFailure(new ApiError({ kind: "deadline", ms: 10_000 }))).toBe(
      "The server did not answer within 10 seconds. Try again.",
    );
    expect(describeFailure(new ApiError({ kind: "malformed", issues: "x" }))).toBe(
      "The server sent data that this page cannot read. Reload the page to get its current version.",
    );
  });

  it("says 1 second, not 1 seconds", () => {
    expect(describeFailure(new ApiError({ kind: "deadline", ms: 1_000 }))).toBe(
      "The server did not answer within 1 second. Try again.",
    );
  });

  it("says what the server said about a refusal, its cause first", () => {
    const problem = {
      code: "shelf::book::missing",
      message: "no book 7",
      cause: "the shelf is empty",
    };

    expect(describeFailure(new ApiError({ kind: "status", status: 404, problem }))).toBe(
      "the shelf is empty",
    );
  });

  it("words a refusal the server said nothing about by its status", () => {
    expect(describeFailure(new ApiError({ kind: "status", status: 409, problem: null }))).toBe(
      "The server refused the request with status 409.",
    );
    expect(describeFailure(new ApiError({ kind: "status", status: 503, problem: null }))).toBe(
      "The server failed with status 503. Try again.",
    );
  });

  it("words an ended session and a request that is too large whatever the server said", () => {
    const problem = { code: "shelf::session::ended", title: "Unauthorized" };

    expect(describeFailure(new ApiError({ kind: "status", status: 401, problem }))).toBe(
      "This page is no longer signed in. Sign in again.",
    );
    expect(describeFailure(new ApiError({ kind: "status", status: 413, problem: null }))).toBe(
      "The request is larger than the server accepts. Send fewer or shorter values.",
    );
  });

  it("uses an app's own words in place of the shared ones", () => {
    const words = { network: "The shelf server did not answer. Start it again." };

    expect(describeFailure(new ApiError({ kind: "network" }), words)).toBe(words.network);
  });
});
