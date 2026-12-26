import { z } from "./zod.ts";

// The failure document's schema, which src/fetch.ts parses a refusal with
// and src/failure.ts offers under `@crumbkit/web/failure`. It is a module
// of its own so that the two need not import each other.

const RunStep = z.object({ kind: z.literal("run"), call: z.string(), all: z.string().optional() });
const TerminalStep = z.object({ kind: z.literal("terminal"), call: z.string() });
const RetryStep = z.object({ kind: z.literal("retry") });

/**
 * What a failure says to do next, tagged by kind: run a command of the
 * tool, have a person run one in a terminal, run another program's command,
 * run the same one again later, make a repair and then take a `run`,
 * `terminal` or `retry` step, follow a hint, or nothing, for a reason. A
 * `run` with `all` runs the call once with every value of the failure's
 * field that `all` names in place of the call's placeholder. An `after`
 * whose next step is of a kind this package does not know keeps its repair.
 */
export const Recovery = z.discriminatedUnion("kind", [
  RunStep,
  TerminalStep,
  z.object({
    kind: z.literal("program"),
    program: z.string(),
    args: z.array(z.string()),
    run: z.string(),
  }),
  RetryStep,
  z.object({
    kind: z.literal("after"),
    repair: z.string(),
    // biome-ignore lint/suspicious/noThenProperty: crumbkit's failure document names this field then
    then: z
      .discriminatedUnion("kind", [RunStep, TerminalStep, RetryStep])
      .optional()
      .catch(undefined),
  }),
  z.object({ kind: z.literal("hint"), text: z.string() }),
  z.object({ kind: z.literal("none"), reason: z.string() }),
]);
export type Recovery = z.infer<typeof Recovery>;

/**
 * A place in a source that a failure points at: the span's byte offset and
 * length, and, when the tool could read the span, its 1-based line and
 * column and the lines around it.
 */
export const Label = z.object({
  offset: z.number().int().nonnegative(),
  length: z.number().int().nonnegative(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
  name: z.string().optional(),
  text: z.string().optional(),
  excerpt: z.object({ line: z.number().int().positive(), text: z.string() }).optional(),
});
export type Label = z.infer<typeof Label>;

/** Reads each entry of a list on its own, and drops one that `schema` refuses. */
function eachReadable<T>(schema: z.ZodType<T>) {
  return z
    .array(z.unknown())
    .transform((entries) =>
      entries.flatMap((entry) => {
        const parsed = schema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      }),
    )
    .optional()
    .catch(undefined);
}

/**
 * A diagnostic that a failure relates to its own: what it says, how severe
 * it is, and its code, cause, advice, page and labels when it has them. It
 * may relate further diagnostics in the same shape, each read on its own.
 * As in the failure itself, a set of labels that cannot be read is dropped
 * whole.
 */
export type Related = {
  message: string;
  severity: "error" | "warning" | "advice";
  code?: string | undefined;
  cause?: string | undefined;
  help?: string | undefined;
  url?: string | undefined;
  labels?: Label[] | undefined;
  related?: Related[] | undefined;
};
export const Related: z.ZodType<Related> = z.object({
  message: z.string(),
  severity: z.enum(["error", "warning", "advice"]),
  code: z.string().optional().catch(undefined),
  cause: z.string().optional().catch(undefined),
  help: z.string().optional().catch(undefined),
  url: z.string().optional().catch(undefined),
  labels: z.array(Label).optional().catch(undefined),
  related: z.lazy(() => eachReadable(Related)),
});

/**
 * A failure document: crumbkit's failure document, which a tool prints and
 * a server answers with, or an RFC 9457 problem document of a refused
 * request, which carries `type`, `title`, `status` and `detail`. Each has a
 * stable `code`. It keeps every field of crumbkit's failure document, which
 * src/document.test.ts checks against the schema that crumbkit publishes. A
 * recovery, an alternative, a label or a related diagnostic of a kind this
 * package does not know is dropped, so a newer tool's failure still reads.
 * Each alternative and each related diagnostic is read on its own, so one
 * that cannot be read leaves the others in place. A field that
 * FailureDocument reads since @crumbkit/web 0.1.1 is dropped when its value
 * has the wrong type, because a problem document may use the same name for
 * a member of its own. Other keys are dropped.
 */
export const FailureDocument = z.object({
  code: z.string(),
  message: z.string().optional(),
  cause: z.string().optional(),
  recovery: Recovery.optional().catch(undefined),
  alternatives: eachReadable(Recovery),
  labels: z.array(Label).optional().catch(undefined),
  fields: z.record(z.string(), z.unknown()).optional(),
  schema: z.string().optional().catch(undefined),
  causes: z.array(z.string()).optional().catch(undefined),
  key: z.string().optional().catch(undefined),
  index: z.number().int().nonnegative().optional().catch(undefined),
  related: eachReadable(Related),
  sentence: z.string().optional().catch(undefined),
  url: z.string().optional().catch(undefined),
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().int().optional(),
  detail: z.string().optional(),
});
export type FailureDocument = z.infer<typeof FailureDocument>;
