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
/** The time in milliseconds since the Unix epoch. */
export declare function now(): number;
/** Runs `run` once, `ms` milliseconds from now. */
export declare function after(ms: number, run: () => void): Cancel;
/** Runs `run` every `ms` milliseconds until it is cancelled. */
export declare function every(ms: number, run: () => void): Cancel;
/** Runs `run` before the next repaint, with the frame's time. */
export declare function nextFrame(run: (time: number) => void): Cancel;
/** Makes `clock` the one this module's functions use, and returns the function that puts the previous one back. */
export declare function installClock(clock: Clock): () => void;
/** A clock for tests, whose time moves only when the test moves it. */
export type FakeClock = Clock & {
    /** Moves the time on by `ms`, running each timer that falls due, in time order, at its own time. */
    advance: (ms: number) => void;
    /** Runs the frame callbacks waiting now; those they ask for wait for the next frame. */
    frame: () => void;
};
/** Returns a fake clock that starts at `start` milliseconds since the Unix epoch. */
export declare function fakeClock(start?: number): FakeClock;
