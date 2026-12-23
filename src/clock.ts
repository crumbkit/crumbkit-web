// The clock's owner (BASE-7): the one module that reads the time or
// schedules work for later. Each function goes through the installed clock,
// which is the browser's unless a test installs a fake one.

/** Stops a timer or a frame request that has not run yet. */
export type Cancel = () => void;

/** A source of the time and of timers. */
export type Clock = {
  /** The time in milliseconds since the Unix epoch. */
  now: () => number;
  /** Runs `run` once, `ms` milliseconds from now. */
  after: (ms: number, run: () => void) => Cancel;
  /** Runs `run` every `ms` milliseconds until it is cancelled. */
  every: (ms: number, run: () => void) => Cancel;
  /** Runs `run` before the next repaint, with the frame's time. */
  nextFrame: (run: (time: number) => void) => Cancel;
};

const browserClock: Clock = {
  now: () => Date.now(),
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
  every: (ms, run) => {
    const timer = setInterval(run, ms);
    return () => clearInterval(timer);
  },
  nextFrame: (run) => {
    const frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  },
};

let installed: Clock = browserClock;

/** The time in milliseconds since the Unix epoch. */
export function now(): number {
  return installed.now();
}

/** Runs `run` once, `ms` milliseconds from now. */
export function after(ms: number, run: () => void): Cancel {
  return installed.after(ms, run);
}

/** Runs `run` every `ms` milliseconds until it is cancelled. */
export function every(ms: number, run: () => void): Cancel {
  return installed.every(ms, run);
}

/** Runs `run` before the next repaint, with the frame's time. */
export function nextFrame(run: (time: number) => void): Cancel {
  return installed.nextFrame(run);
}

/** Makes `clock` the one this module's functions use, and returns the function that puts the previous one back. */
export function installClock(clock: Clock): () => void {
  const previous = installed;
  installed = clock;
  return () => {
    installed = previous;
  };
}

/** A clock for tests, whose time moves only when the test moves it. */
export type FakeClock = Clock & {
  /** Moves the time on by `ms`, running each timer that falls due, in time order, at its own time. */
  advance: (ms: number) => void;
  /** Runs the frame callbacks waiting now; those they ask for wait for the next frame. */
  frame: () => void;
};

type Timer = { at: number; every: number | null; run: () => void; order: number };

/** Returns a fake clock that starts at `start` milliseconds since the Unix epoch. */
export function fakeClock(start = 0): FakeClock {
  let time = start;
  let order = 0;
  const timers = new Set<Timer>();
  let frames = new Set<(time: number) => void>();

  // As in a browser, a delay below 0 runs at once, and an interval below
  // 1 ms runs once per millisecond, so `advance` always ends.
  const schedule = (ms: number, repeat: number | null, run: () => void): Cancel => {
    const timer: Timer = { at: time + Math.max(ms, 0), every: repeat, run, order: order++ };
    timers.add(timer);
    return () => {
      timers.delete(timer);
    };
  };

  /** The timer that falls due first by `until`, the earliest scheduled first among equals. */
  const due = (until: number): Timer | undefined => {
    let first: Timer | undefined;
    for (const timer of timers) {
      if (
        timer.at <= until &&
        (first === undefined ||
          timer.at < first.at ||
          (timer.at === first.at && timer.order < first.order))
      ) {
        first = timer;
      }
    }
    return first;
  };

  return {
    now: () => time,
    after: (ms, run) => schedule(ms, null, run),
    every: (ms, run) => schedule(Math.max(ms, 1), Math.max(ms, 1), run),
    nextFrame: (run) => {
      frames.add(run);
      return () => {
        frames.delete(run);
      };
    },
    advance: (ms) => {
      const until = time + ms;
      for (let timer = due(until); timer !== undefined; timer = due(until)) {
        time = timer.at;
        if (timer.every === null) {
          timers.delete(timer);
        } else {
          timer.at += timer.every;
          timer.order = order++;
        }
        timer.run();
      }
      time = until;
    },
    frame: () => {
      const waiting = frames;
      frames = new Set();
      for (const run of waiting) {
        run(time);
      }
    },
  };
}
