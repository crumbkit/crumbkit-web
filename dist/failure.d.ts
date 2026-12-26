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
/**
 * Returns what to tell a person about `error`: what happened and what to do
 * next. For a refusal it says what the server said, its `cause`, `message`,
 * `detail` or `title` in that order, except for a 401 or a 413, which it
 * words itself. `words` replaces any of the shared words.
 */
export declare function describeFailure(error: unknown, words?: Partial<FailureWords>): string;
