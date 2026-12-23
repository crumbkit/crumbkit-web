import { describe, expect, it } from "vitest";
import { z } from "./zod.ts";

describe("@crumbkit/web/zod", () => {
  it("turns on jitless parsing before any schema is built", () => {
    expect(z.config().jitless).toBe(true);
  });
});
