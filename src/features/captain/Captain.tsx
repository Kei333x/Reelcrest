import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { CAPTAIN_VIEW_BOX } from "./drawing";
import { type Mood, POSES } from "./mood";
import { animateCaptain, type LiveCaptain, prefersStillness } from "./motion";
import { useFlightLog } from "./store";

const DELIVERY_MS = 2600;
const BLINK_EVERY_MS = 4300;

/** The dive towards the list when a download is added, and back to the perch. */
const DIVE: Keyframe[] = [
  { transform: "none" },
  { transform: "translate(40px,-14px) rotate(8deg)", offset: 0.16 },
  { transform: "translate(250px,120px) rotate(62deg)", offset: 0.46 },
  { transform: "translate(430px,60px) rotate(-14deg)", offset: 0.64 },
  { transform: "translate(170px,-46px) rotate(-10deg)", offset: 0.84 },
  { transform: "none" },
];

/** Captain Reelcrest. Decorative: the text of the header always says the same thing. */
export function Captain({ mood, className }: { mood: Mood; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const captain = useRef<LiveCaptain | null>(null);
  const firstMood = useRef(mood);
  const added = useFlightLog((s) => s.added);
  const completed = useFlightLog((s) => s.completed);
  const seen = useRef({ added, completed });

  useEffect(() => {
    if (!ref.current) return;
    const live = animateCaptain(ref.current, POSES[firstMood.current]);
    captain.current = live;
    const timer = setInterval(live.blink, BLINK_EVERY_MS);
    return () => {
      clearInterval(timer);
      live.dispose();
      captain.current = null;
    };
  }, []);

  useEffect(() => captain.current?.setPose(POSES[mood]), [mood]);

  useEffect(() => {
    if (completed > seen.current.completed) captain.current?.react(POSES.delivery, DELIVERY_MS);
    seen.current.completed = completed;
  }, [completed]);

  useEffect(() => {
    const isNew = added > seen.current.added;
    seen.current.added = added;
    const svg = ref.current;
    if (!isNew || !svg || prefersStillness() || typeof svg.animate !== "function") return;
    // A playlist adds many at once: one dive is enough.
    if (svg.getAnimations().length > 0) return;
    svg.animate(DIVE, { duration: 1150, easing: "ease-in-out" });
  }, [added]);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={CAPTAIN_VIEW_BOX}
      data-mood={mood}
      className={cn("pointer-events-none overflow-visible", className)}
    />
  );
}
