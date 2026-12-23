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

/** Each effect with its owner, its call text, and samples of that text the pattern must catch. */
const effects = [
  {
    effect: "the network",
    owner: "fetch.ts",
    call: /\bfetch\s*(\(|\.\s*(call|apply|bind)\b)|\b(XMLHttpRequest|WebSocket|EventSource)\b/,
    samples: [
      "fetch(path)",
      "fetch.call(null, path)",
      "new XMLHttpRequest()",
      "new WebSocket(url)",
      "new EventSource(url)",
    ],
  },
  {
    effect: "storage",
    owner: "storage.ts",
    call: /\b(localStorage|sessionStorage)\b/,
    samples: ["localStorage.getItem(key)", "sessionStorage.setItem(key, value)"],
  },
  {
    effect: "the clock and its timers",
    owner: "clock.ts",
    call: /\bnew\s+Date\b|\bDate\s*(\(|\.\s*now\b)|\bperformance\s*\.\s*now\b|\b(setInterval|setTimeout|clearInterval|clearTimeout|requestAnimationFrame|cancelAnimationFrame)\s*\(/,
    samples: [
      "Date.now()",
      "new Date()",
      "Date()",
      "performance.now()",
      "setTimeout(run, 5)",
      "requestAnimationFrame(run)",
    ],
  },
  {
    effect: "navigator",
    owner: "clipboard.ts",
    call: /\bnavigator\b/,
    samples: ["navigator.clipboard.writeText(text)"],
  },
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

  it.each(effects)("catches every sample of $effect", ({ call, samples }) => {
    expect(samples.filter((sample) => !call.test(sample))).toEqual([]);
  });

  it.each(effects)("$owner holds $effect", ({ owner, call }) => {
    const text = shipped.find(({ name }) => name === owner)?.text ?? "";

    expect(call.test(text)).toBe(true);
  });
});
