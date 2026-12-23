// The clock's owner (BASE-7): the one module that reads the time or
// schedules work for later. Each function goes through the installed clock,
// which is the browser's unless a test installs a fake one.
const browserClock = {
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
let installed = browserClock;
/** The time in milliseconds since the Unix epoch. */
export function now() {
    return installed.now();
}
/** Runs `run` once, `ms` milliseconds from now. */
export function after(ms, run) {
    return installed.after(ms, run);
}
/** Runs `run` every `ms` milliseconds until it is cancelled. */
export function every(ms, run) {
    return installed.every(ms, run);
}
/** Runs `run` before the next repaint, with the frame's time. */
export function nextFrame(run) {
    return installed.nextFrame(run);
}
/** Makes `clock` the one this module's functions use, and returns the function that puts the previous one back. */
export function installClock(clock) {
    const previous = installed;
    installed = clock;
    return () => {
        installed = previous;
    };
}
/** Returns a fake clock that starts at `start` milliseconds since the Unix epoch. */
export function fakeClock(start = 0) {
    let time = start;
    let order = 0;
    const timers = new Set();
    let frames = new Set();
    // As in a browser, a delay below 0 runs at once, and an interval below
    // 1 ms runs once per millisecond, so `advance` always ends.
    const schedule = (ms, repeat, run) => {
        const timer = { at: time + Math.max(ms, 0), every: repeat, run, order: order++ };
        timers.add(timer);
        return () => {
            timers.delete(timer);
        };
    };
    /** The timer that falls due first by `until`, the earliest scheduled first among equals. */
    const due = (until) => {
        let first;
        for (const timer of timers) {
            if (timer.at <= until &&
                (first === undefined ||
                    timer.at < first.at ||
                    (timer.at === first.at && timer.order < first.order))) {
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
                }
                else {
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
