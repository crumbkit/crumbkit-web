import { describe, expect, it } from "vitest";
import { failureSchema } from "./api/generated/failure/failureSchema.ts";
import { relatedSchema } from "./api/generated/failure/relatedSchema.ts";
import { FailureDocument } from "./document.ts";

// FailureDocument is written by hand, so that it can drop a recovery or a
// label of a kind it does not know and keep the rest of the failure. These
// tests hold it to the zod schema that kubb.config.ts generates from the
// copy of crumbkit's published schema in schemas/: every document that
// crumbkit's schema allows must read in full. When a copy of a newer
// crumbkit adds a recovery kind or a field, the coverage tests fail until a
// document below holds it.

/** The fields that every crumbkit failure document holds. */
const base = {
  schema: "crumbkit/failure/v1",
  code: "shelf::books::not_found",
  message: "no book has the id 7",
  recovery: { kind: "retry" },
};

const documents: Record<string, Record<string, unknown>> = {
  "a run recovery": { ...base, recovery: { kind: "run", call: "shelf books list" } },
  "a run recovery over every value of a field": {
    ...base,
    recovery: { kind: "run", call: "shelf books show <ID>...", all: "ids" },
    fields: { ids: ["7", "8"] },
  },
  "a terminal recovery": { ...base, recovery: { kind: "terminal", call: "shelf sign-in" } },
  "a program recovery": {
    ...base,
    recovery: { kind: "program", program: "git", args: ["fetch"], run: "git fetch" },
  },
  "a retry recovery": base,
  "an after recovery whose next step is a run": {
    ...base,
    recovery: {
      kind: "after",
      repair: "Close the other shelf.",
      // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
      then: { kind: "run", call: "shelf open", all: "ids" },
    },
  },
  "an after recovery whose next step is a terminal": {
    ...base,
    recovery: {
      kind: "after",
      repair: "Unlock the shelf.",
      // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
      then: { kind: "terminal", call: "shelf sign-in" },
    },
  },
  "an after recovery whose next step is a retry": {
    ...base,
    // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
    recovery: { kind: "after", repair: "Free some disk.", then: { kind: "retry" } },
  },
  "a hint recovery": { ...base, recovery: { kind: "hint", text: "List the books first." } },
  "a none recovery": { ...base, recovery: { kind: "none", reason: "The book was removed." } },
  alternatives: {
    ...base,
    alternatives: [
      { kind: "hint", text: "Look again." },
      // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
      { kind: "after", repair: "Close the other shelf.", then: { kind: "retry" } },
    ],
  },
  "a cause": { ...base, cause: "the shelf holds 3 books: the index is stale" },
  causes: { ...base, causes: ["The id is too long.", "The id holds a space."] },
  "fields of every value type": {
    ...base,
    fields: {
      id: "7",
      count: 3,
      shown: true,
      owner: null,
      ids: ["7", 8],
      book: { title: "Ulysses", pages: [1, 2], loaned: { to: null } },
    },
  },
  "a key and its index in a batch": { ...base, key: "book-7", index: 2 },
  labels: {
    ...base,
    labels: [
      { offset: 0, length: 4 },
      {
        offset: 12,
        length: 3,
        line: 2,
        column: 5,
        name: "shelf.toml",
        text: "this id",
        excerpt: { line: 1, text: "[shelf]\nid = 7\n" },
      },
    ],
  },
  "related diagnostics": {
    ...base,
    related: [
      {
        message: "the shelf was opened here",
        severity: "advice",
        code: "shelf-open",
        cause: "the lock is held",
        help: "Close it first.",
        url: "https://example.test/shelf-open",
        labels: [{ offset: 0, length: 4, line: 1, column: 1 }],
        related: [{ message: "and locked here", severity: "warning" }],
      },
      { message: "the book is missing", severity: "error" },
    ],
  },
  "a sentence": { ...base, sentence: "The book cannot be found." },
  "a url": { ...base, url: "https://example.test/books/not-found" },
};

/** Returns the kind of each member of a generated union of recovery steps. */
function kindsOf(union: {
  options: readonly { shape: { kind: { options: readonly string[] } } }[];
}) {
  return union.options.flatMap((option) => option.shape.kind.options);
}

describe("FailureDocument against crumbkit's published failure schema", () => {
  it.each(Object.entries(documents))("reads a document with %s in full", (_name, document) => {
    expect(failureSchema.parse(document)).toEqual(document);
    expect(FailureDocument.parse(document)).toEqual(document);
  });

  it("has a document for each recovery kind of the published schema", () => {
    const recovery = failureSchema.shape.recovery;
    const kinds = kindsOf(recovery);
    // The kinds a step may take after a repair, such as `after, then retry`.
    const thenKinds = recovery.options.flatMap((option) =>
      "then" in option.shape ? kindsOf(option.shape.then) : [],
    );
    const recoveries = Object.values(documents).map((document) => document.recovery);

    const missing = [
      ...kinds.filter((kind) => !recoveries.some((step) => kindOf(step) === kind)),
      ...thenKinds
        .filter((kind) => !recoveries.some((step) => kindOf(thenOf(step)) === kind))
        .map((kind) => `after, then ${kind}`),
    ];

    expect(kinds.length).toBeGreaterThan(0);
    expect(thenKinds.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  it("has a document for each optional field of the published schema", () => {
    const required = Object.keys(base);
    const optional = Object.keys(failureSchema.shape).filter((field) => !required.includes(field));

    const missing = optional.filter(
      (field) => !Object.values(documents).some((document) => field in document),
    );

    expect(optional.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  it("has a document for each field of a label and of a related diagnostic, and each severity", () => {
    const labelFields = Object.keys(failureSchema.shape.labels.unwrap().element.shape);
    const relatedFields = Object.keys(relatedSchema.shape);
    const severities = relatedSchema.shape.severity.options;
    const labels = Object.values(documents).flatMap((document) => listOf(document.labels));
    const related = Object.values(documents).flatMap((document) => nested(document.related));

    const missing = [
      ...labelFields
        .filter((field) => !labels.some((label) => hasKey(label, field)))
        .map((field) => `label ${field}`),
      ...relatedFields
        .filter((field) => !related.some((entry) => hasKey(entry, field)))
        .map((field) => `related ${field}`),
      ...severities.filter(
        (severity) =>
          !related.some((entry) => hasKey(entry, "severity") && entry.severity === severity),
      ),
    ];

    expect(labelFields.length).toBeGreaterThan(0);
    expect(relatedFields.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});

/** Returns `value` when it is a list, and an empty list otherwise. */
function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Returns each related diagnostic of a list, and those it relates, at every level. */
function nested(value: unknown): unknown[] {
  return listOf(value).flatMap((entry) => [
    entry,
    ...nested(hasKey(entry, "related") ? entry.related : []),
  ]);
}

/** Says whether `value` is an object that holds `key`. */
function hasKey<K extends string>(value: unknown, key: K): value is Record<K, unknown> {
  return typeof value === "object" && value !== null && key in value;
}

/** Returns the `kind` of a recovery step, or undefined when it has none. */
function kindOf(step: unknown): unknown {
  return typeof step === "object" && step !== null && "kind" in step ? step.kind : undefined;
}

/** Returns the `then` of an after step, or undefined when it has none. */
function thenOf(step: unknown): unknown {
  return typeof step === "object" && step !== null && "then" in step ? step.then : undefined;
}
