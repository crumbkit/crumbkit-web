import { z } from "./zod.ts";
/**
 * What a failure says to do next, tagged by kind: run a command of the
 * tool, have a person run one in a terminal, run another program's command,
 * run the same one again later, make a repair and then take a `run`,
 * `terminal` or `retry` step, follow a hint, or nothing, for a reason. A
 * `run` with `all` runs the call once with every value of the failure's
 * field that `all` names in place of the call's placeholder. An `after`
 * whose next step is of a kind this package does not know keeps its repair.
 */
export declare const Recovery: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"run">;
    call: z.ZodString;
    all: z.ZodOptional<z.ZodString>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"terminal">;
    call: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"program">;
    program: z.ZodString;
    args: z.ZodArray<z.ZodString>;
    run: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"retry">;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"after">;
    repair: z.ZodString;
    then: z.ZodCatch<z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"run">;
        call: z.ZodString;
        all: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"terminal">;
        call: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"retry">;
    }, z.core.$strip>], "kind">>>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"hint">;
    text: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"none">;
    reason: z.ZodString;
}, z.core.$strip>], "kind">;
export type Recovery = z.infer<typeof Recovery>;
/**
 * A place in a source that a failure points at: the span's byte offset and
 * length, and, when the tool could read the span, its 1-based line and
 * column and the lines around it.
 */
export declare const Label: z.ZodObject<{
    offset: z.ZodNumber;
    length: z.ZodNumber;
    line: z.ZodOptional<z.ZodNumber>;
    column: z.ZodOptional<z.ZodNumber>;
    name: z.ZodOptional<z.ZodString>;
    text: z.ZodOptional<z.ZodString>;
    excerpt: z.ZodOptional<z.ZodObject<{
        line: z.ZodNumber;
        text: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type Label = z.infer<typeof Label>;
/**
 * A failure document: crumbkit's failure document, which a tool prints and
 * a server answers with, or an RFC 9457 problem document of a refused
 * request, which carries `type`, `title`, `status` and `detail`. Each has a
 * stable `code`. It keeps every field of crumbkit's failure document, which
 * src/document.test.ts checks against the schema that crumbkit publishes. A
 * recovery, an alternative, a label or a related diagnostic of a kind this
 * package does not know is dropped, so a newer tool's failure still reads.
 * Each alternative and each related diagnostic is read on its own, so one
 * that cannot be read leaves the others in place. Other keys are dropped.
 */
export declare const FailureDocument: z.ZodObject<{
    code: z.ZodString;
    message: z.ZodOptional<z.ZodString>;
    cause: z.ZodOptional<z.ZodString>;
    recovery: z.ZodCatch<z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"run">;
        call: z.ZodString;
        all: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"terminal">;
        call: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"program">;
        program: z.ZodString;
        args: z.ZodArray<z.ZodString>;
        run: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"retry">;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"after">;
        repair: z.ZodString;
        then: z.ZodCatch<z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"run">;
            call: z.ZodString;
            all: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"terminal">;
            call: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"retry">;
        }, z.core.$strip>], "kind">>>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"hint">;
        text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"none">;
        reason: z.ZodString;
    }, z.core.$strip>], "kind">>>;
    alternatives: z.ZodCatch<z.ZodOptional<z.ZodPipe<z.ZodArray<z.ZodUnknown>, z.ZodTransform<({
        kind: "run";
        call: string;
        all?: string | undefined;
    } | {
        kind: "terminal";
        call: string;
    } | {
        kind: "retry";
    } | {
        kind: "program";
        program: string;
        args: string[];
        run: string;
    } | {
        kind: "after";
        repair: string;
        then?: {
            kind: "run";
            call: string;
            all?: string | undefined;
        } | {
            kind: "terminal";
            call: string;
        } | {
            kind: "retry";
        } | undefined;
    } | {
        kind: "hint";
        text: string;
    } | {
        kind: "none";
        reason: string;
    })[], unknown[]>>>>;
    labels: z.ZodCatch<z.ZodOptional<z.ZodArray<z.ZodObject<{
        offset: z.ZodNumber;
        length: z.ZodNumber;
        line: z.ZodOptional<z.ZodNumber>;
        column: z.ZodOptional<z.ZodNumber>;
        name: z.ZodOptional<z.ZodString>;
        text: z.ZodOptional<z.ZodString>;
        excerpt: z.ZodOptional<z.ZodObject<{
            line: z.ZodNumber;
            text: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>>>>;
    fields: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    schema: z.ZodOptional<z.ZodString>;
    causes: z.ZodCatch<z.ZodOptional<z.ZodArray<z.ZodString>>>;
    key: z.ZodOptional<z.ZodString>;
    index: z.ZodOptional<z.ZodNumber>;
    related: z.ZodCatch<z.ZodOptional<z.ZodPipe<z.ZodArray<z.ZodUnknown>, z.ZodTransform<{
        message: string;
        severity: "advice" | "error" | "warning";
        code?: string | undefined;
        cause?: string | undefined;
        help?: string | undefined;
        url?: string | undefined;
        labels?: {
            offset: number;
            length: number;
            line?: number | undefined;
            column?: number | undefined;
            name?: string | undefined;
            text?: string | undefined;
            excerpt?: {
                line: number;
                text: string;
            } | undefined;
        }[] | undefined;
        related?: {
            message: string;
            severity: "advice" | "error" | "warning";
            code?: string | undefined;
            cause?: string | undefined;
            help?: string | undefined;
            url?: string | undefined;
            labels?: {
                offset: number;
                length: number;
                line?: number | undefined;
                column?: number | undefined;
                name?: string | undefined;
                text?: string | undefined;
                excerpt?: {
                    line: number;
                    text: string;
                } | undefined;
            }[] | undefined;
            related?: /*elided*/ any[] | undefined;
        }[] | undefined;
    }[], unknown[]>>>>;
    sentence: z.ZodOptional<z.ZodString>;
    url: z.ZodOptional<z.ZodString>;
    type: z.ZodOptional<z.ZodString>;
    title: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodNumber>;
    detail: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type FailureDocument = z.infer<typeof FailureDocument>;
