import { afterEach, describe, expect, it, vi } from "vitest";
// `after` is imported under another name, because Biome reads a bare
// `after(...)` call as a test hook.
import { every, fakeClock, installClock, nextFrame, now, after as runAfter } from "./clock.ts";

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
  vi.useRealTimers();
});

describe("the system clock", () => {
  it("reads the wall-clock time", () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 });

    expect(now()).toBe(1_700_000_000_000);
  });

  it("runs a timer once, an interval until it is cancelled, and neither once cancelled", () => {
    vi.useFakeTimers();
    const once = vi.fn();
    const repeated = vi.fn();
    const cancelled = vi.fn();

    runAfter(100, once);
    const stop = every(100, repeated);
    runAfter(100, cancelled)();
    vi.advanceTimersByTime(250);
    stop();
    vi.advanceTimersByTime(250);

    expect(once).toHaveBeenCalledOnce();
    expect(repeated).toHaveBeenCalledTimes(2);
    expect(cancelled).not.toHaveBeenCalled();
  });

  it("asks the browser for the next animation frame, and cancels it", () => {
    const request = vi.fn((_run: FrameRequestCallback) => 7);
    const cancel = vi.fn();
    vi.stubGlobal("requestAnimationFrame", request);
    vi.stubGlobal("cancelAnimationFrame", cancel);

    nextFrame(() => {})();

    expect(request).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledWith(7);
  });
});

describe("fakeClock", () => {
  it("stands in for the system clock until it is restored", () => {
    const clock = fakeClock(5_000);
    restore = installClock(clock);

    clock.advance(250);

    expect(now()).toBe(5_250);
  });

  it("runs each due timer in time order, at its own time", () => {
    const clock = fakeClock();
    restore = installClock(clock);
    const seen: string[] = [];

    runAfter(30, () => seen.push(`late at ${now()}`));
    runAfter(10, () => seen.push(`early at ${now()}`));
    every(20, () => seen.push(`every at ${now()}`));
    clock.advance(45);

    expect(seen).toEqual(["early at 10", "every at 20", "late at 30", "every at 40"]);
    expect(now()).toBe(45);
  });

  it("runs an interval of 0 ms once per millisecond, so advance ends", () => {
    const clock = fakeClock();
    const run = vi.fn();

    clock.every(0, run);
    clock.advance(3);

    expect(run).toHaveBeenCalledTimes(3);
  });

  it("runs a timer with a negative delay at once, without moving the time back", () => {
    const clock = fakeClock(100);
    const seen: number[] = [];

    clock.after(-50, () => seen.push(clock.now()));
    clock.advance(0);

    expect(seen).toEqual([100]);
  });

  it("runs no timer that was cancelled", () => {
    const clock = fakeClock();
    const run = vi.fn();

    clock.after(10, run)();
    clock.every(10, run)();
    clock.advance(100);

    expect(run).not.toHaveBeenCalled();
  });

  it("runs the waiting frame callbacks on frame, and leaves those they ask for to the next frame", () => {
    const clock = fakeClock(1_000);
    const seen: number[] = [];

    clock.nextFrame((time) => {
      seen.push(time);
      clock.nextFrame((later) => seen.push(later + 1));
    });
    clock.nextFrame(() => seen.push(-1))();
    clock.frame();

    expect(seen).toEqual([1_000]);

    clock.frame();

    expect(seen).toEqual([1_000, 1_001]);
  });
});
