import { type Bird, buildCaptain, type Pose } from "./drawing";

/** Stiffness and damping of each number: the goggles snap, the body follows slowly. */
const SPRINGS: Record<keyof Pose, readonly [number, number]> = {
  lift: [230, 15],
  crest: [150, 20],
  goggles: [210, 15],
  lean: [150, 20],
  nod: [150, 15],
  carry: [260, 17],
  lookX: [260, 30],
  lookY: [260, 30],
  blink: [2600, 100],
};
const KEYS = Object.keys(SPRINGS) as (keyof Pose)[];
const BLINK_MS = 110;

/** `true` if the user asked Windows for less animation. */
export function prefersStillness(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export interface LiveCaptain {
  /** Moves to a pose and stays there. */
  setPose: (pose: Pose) => void;
  /** Holds a pose for a while, then goes back. */
  react: (pose: Pose, ms: number) => void;
  blink: () => void;
  dispose: () => void;
}

/** A Captain that moves: every number follows its target like a spring. When nothing moves, nothing runs. */
export function animateCaptain(svg: SVGSVGElement, initial: Pose): LiveCaptain {
  const bird: Bird = buildCaptain(svg, initial);
  let base = initial;
  let goal: Pose = { ...initial };
  const velocity: Partial<Pose> = {};
  let frame = 0;
  let last = 0;
  let back: ReturnType<typeof setTimeout> | undefined;
  let eyelid: ReturnType<typeof setTimeout> | undefined;

  const step = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016) / 2;
    last = now;
    let moving = false;
    const next = { ...bird.pose };
    for (const key of KEYS) {
      const [stiffness, damping] = SPRINGS[key];
      let value = next[key];
      let speed = velocity[key] ?? 0;
      for (let i = 0; i < 2; i++) {
        speed += ((goal[key] - value) * stiffness - speed * damping) * dt;
        value += speed * dt;
      }
      if (Math.abs(goal[key] - value) < 0.003 && Math.abs(speed) < 0.02) {
        value = goal[key];
        speed = 0;
      } else {
        moving = true;
      }
      velocity[key] = speed;
      next[key] = value;
    }
    next.lift = Math.max(-0.12, Math.min(3.3, next.lift));
    bird.draw(next);
    frame = moving ? requestAnimationFrame(step) : 0;
  };

  const go = () => {
    // Frames do not run in a hidden window: the pose must be right when it is shown again.
    if (prefersStillness() || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      bird.draw({ ...goal });
    } else if (frame === 0) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };

  return {
    setPose(pose) {
      base = pose;
      // A reaction still showing ends by itself, in the new pose.
      if (back !== undefined) return;
      goal = { ...pose };
      go();
    },
    react(pose, ms) {
      clearTimeout(back);
      goal = { ...pose };
      go();
      back = setTimeout(() => {
        back = undefined;
        goal = { ...base };
        go();
      }, ms);
    },
    blink() {
      if (prefersStillness() || document.hidden) return;
      goal.blink = 1;
      go();
      clearTimeout(eyelid);
      eyelid = setTimeout(() => {
        goal.blink = 0;
        go();
      }, BLINK_MS);
    },
    dispose() {
      cancelAnimationFrame(frame);
      clearTimeout(back);
      clearTimeout(eyelid);
      svg.replaceChildren();
    },
  };
}
