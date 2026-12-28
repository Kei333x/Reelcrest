import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Captain } from "./Captain";
import { crestPaths } from "./drawing";
import { useFlightLog } from "./store";

const carriedOpacity = (svg: Element | null) =>
  // The film frame is the only group drawn with a nested picture.
  svg?.querySelector("svg")?.parentElement?.getAttribute("opacity");

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  useFlightLog.setState({ failed: new Set(), added: 0, completed: 0 });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Captain", () => {
  it("is hidden from screen readers", () => {
    const { container } = render(<Captain mood="idle" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("carries the video for a moment when a download completes, not at startup", () => {
    useFlightLog.setState({ completed: 3 });
    const { container } = render(<Captain mood="work" />);
    const svg = container.firstElementChild;
    expect(carriedOpacity(svg)).toBe("0");
    act(() => useFlightLog.getState().noteStatus("1", "done"));
    expect(carriedOpacity(svg)).toBe("1");
    act(() => vi.advanceTimersByTime(3000));
    expect(carriedOpacity(svg)).toBe("0");
  });

  it("requests no animation frame with reduced motion", () => {
    const frame = vi.spyOn(globalThis, "requestAnimationFrame");
    const { rerender } = render(<Captain mood="idle" />);
    rerender(<Captain mood="need" />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(frame).not.toHaveBeenCalled();
  });

  it("draws valid crest feathers at every height", () => {
    for (const lift of [-0.12, 0, 1, 2.5, 3, 3.3]) {
      const paths = crestPaths(lift);
      expect(paths).toHaveLength(6);
      for (const d of paths) expect(d).not.toMatch(/NaN|Infinity/);
    }
  });
});

describe("useFlightLog", () => {
  it("forgets a failure when the download is retried or removed", () => {
    const log = useFlightLog.getState();
    log.noteStatus("a", "error");
    log.noteStatus("b", "error");
    expect(useFlightLog.getState().failed.size).toBe(2);
    log.noteStatus("a", "queued");
    log.noteRemoved("b");
    expect(useFlightLog.getState().failed.size).toBe(0);
  });
});
