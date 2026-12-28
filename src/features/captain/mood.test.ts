import { describe, expect, it } from "vitest";
import { makeRow } from "../downloads/fixtures";
import { situationOf } from "./mood";

const running = (bytesDone: number, bytesTotal: number | null, speedBps: number) =>
  makeRow({ status: "downloading", bytesDone, bytesTotal, speedBps });

describe("situationOf", () => {
  it("adds up speed, sizes and time left of the running downloads", () => {
    const s = situationOf([running(50, 100, 10), running(100, 400, 25)], 0, false);
    expect(s).toMatchObject({ mood: "work", running: 2, waiting: 0, speedBps: 35, etaS: 10 });
  });

  it("averages the progress of all the unfinished downloads", () => {
    const rows = [
      makeRow({ status: "downloading", progress: 0.5 }),
      makeRow({ status: "paused", progress: 0.25 }),
      makeRow({ status: "queued", progress: null }),
    ];
    expect(situationOf(rows, 0, false).progress).toBe(0.25);
    expect(situationOf([], 0, false).progress).toBe(0);
  });

  it("does not guess the time left when a size is unknown", () => {
    const s = situationOf([running(50, 100, 10), running(5, null, 10)], 0, false);
    expect(s.etaS).toBeNull();
    expect(s.speedBps).toBe(20);
  });

  it("has no speed while video and audio are being joined", () => {
    const s = situationOf([makeRow({ status: "postprocessing" })], 0, false);
    expect(s).toMatchObject({ mood: "work", running: 1, speedBps: null, etaS: null });
  });

  it("counts paused and queued downloads as waiting", () => {
    const s = situationOf([makeRow({ status: "paused" }), makeRow({ status: "queued" })], 0, false);
    expect(s).toMatchObject({ mood: "idle", running: 0, waiting: 2 });
  });

  it("asks for the user only when nothing is running, and looks at the link first of all", () => {
    expect(situationOf([], 1, false).mood).toBe("need");
    expect(situationOf([running(1, 2, 1)], 1, false).mood).toBe("work");
    expect(situationOf([running(1, 2, 1)], 1, true).mood).toBe("look");
  });
});
