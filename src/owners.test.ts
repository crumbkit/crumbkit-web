import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// BASE-7 gives each effect one owner. Biome refuses the bare globals of
// each effect outside its owner, but a biome-ignore comment turns that off
// for one line, and a global reached through another object passes it. So
// this test reads the text of every shipped file under src/, the tests
// aside, and fails when a file other than an effect's owner holds that
// effect's call text. It reads text, so it does not see a call reached by
// another spelling, such as a renamed global.

/** The directory that holds the package's source. */
const source = import.meta.dirname;

/** Each effect with its owner and its call text. */
const effects = [
  { effect: "fetch", owner: "fetch.ts", call: /\bfetch\s*\(/ },
  { effect: "storage", owner: "storage.ts", call: /\b(localStorage|sessionStorage)\b/ },
  {
    effect: "the clock and its timers",
    owner: "clock.ts",
    call: /\b(Date\.now|performance\.now|setInterval|setTimeout|clearInterval|clearTimeout|requestAnimationFrame|cancelAnimationFrame)\s*\(/,
  },
  { effect: "navigator", owner: "clipboard.ts", call: /\bnavigator\b/ },
];

const shipped = readdirSync(source)
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
  .map((name) => ({ name, text: readFileSync(join(source, name), "utf8") }));

describe("each effect's owner (BASE-7)", () => {
  it.each(effects)("is the only shipped file that holds $effect", ({ owner, call }) => {
    const callers = shipped
      .filter(({ name, text }) => name !== owner && call.test(text))
      .map(({ name }) => name);

    expect(callers).toEqual([]);
  });

  it.each(effects)("$owner holds $effect", ({ owner, call }) => {
    const text = shipped.find(({ name }) => name === owner)?.text ?? "";

    expect(call.test(text)).toBe(true);
  });
});
