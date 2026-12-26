import { ApiError } from "./fetch.ts";

// crumbkit's failure document and the one shared wording of a failed
// request (APP-14). An app passes its own words for the cases where it can
// say more, such as which program to start again.

// biome-ignore lint/performance/noBarrelFile: src/fetch.ts needs these schemas too, and a module of their own keeps it and this one from importing each other
export { FailureDocument, Label, Recovery, Related } from "./document.ts";

/** The words of each failure that `describeFailure` does not take from the server. */
export type FailureWords = {
  /** An error that is no ApiError, whose own message the page never shows. */
  unknown: string;
  network: string;
  deadline: (ms: number) => string;
  malformed: string;
  /** A 401 refusal. */
  signedOut: string;
  /** A 413 refusal. */
  tooLarge: string;
};

const sharedWords: FailureWords = {
  unknown: "Something went wrong. Reload the page to try again.",
  network: "The server did not answer. Check your connection, then try again.",
  deadline: (ms) =>
    `The server did not answer within ${ms / 1000} ${ms === 1000 ? "second" : "seconds"}. Try again.`,
  malformed:
    "The server sent data that this page cannot read. Reload the page to get its current version.",
  signedOut: "This page is no longer signed in. Sign in again.",
  tooLarge: "The request is larger than the server accepts. Send fewer or shorter values.",
};

/**
 * Returns what to tell a person about `error`: what happened and what to do
 * next. For a refusal it says what the server said, its `cause`, `message`,
 * `detail` or `title` in that order, except for a 401 or a 413, which it
 * words itself. `words` replaces any of the shared words.
 */
export function describeFailure(error: unknown, words: Partial<FailureWords> = {}): string {
  const said = { ...sharedWords, ...words };
  if (!(error instanceof ApiError)) {
    return said.unknown;
  }
  const { failure } = error;
  switch (failure.kind) {
    case "network":
      return said.network;
    case "deadline":
      return said.deadline(failure.ms);
    case "malformed":
      return said.malformed;
    case "status": {
      if (failure.status === 401) {
        return said.signedOut;
      }
      if (failure.status === 413) {
        return said.tooLarge;
      }
      const { problem } = failure;
      const told = problem?.cause ?? problem?.message ?? problem?.detail ?? problem?.title;
      if (told !== undefined) {
        return told;
      }
      return failure.status < 500
        ? `The server refused the request with status ${failure.status}.`
        : `The server failed with status ${failure.status}. Try again.`;
    }
  }
}
