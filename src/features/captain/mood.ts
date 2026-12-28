import type { DownloadRow_Serialize } from "@/bindings";
import { type Pose, REST } from "./drawing";

export type Mood = "work" | "look" | "need" | "idle";

export const POSES: Record<Mood | "delivery", Pose> = {
  /** Goggles down, leaning into the wind. */
  work: { ...REST, goggles: 1, lift: 2.2, lean: 23, nod: -3 },
  /** Leaning towards the link. */
  look: { ...REST, goggles: 1, lift: 1.7, lean: 31, nod: 15, lookX: 1, lookY: 0.4 },
  /** Crest upright: something needs the user. */
  need: { ...REST, lift: 2.85, crest: 0.84, nod: 8, lookX: 0.8, lookY: 0.5 },
  idle: { ...REST, lift: 1.2, lean: 17, lookX: 0.4, lookY: 0.3 },
  /** A finished video in the beak. */
  delivery: { ...REST, lift: 1.7, nod: -4, carry: 1 },
};

export interface Situation {
  mood: Mood;
  running: number;
  waiting: number;
  failed: number;
  /** Total speed; `null` when nothing is being downloaded (e.g. only joining video and audio). */
  speedBps: number | null;
  /** Time left for all the running downloads; `null` if unknown. */
  etaS: number | null;
  /**
   * Average progress of the unfinished downloads, from 0 to 1. Not computed from the bytes: with separate
   * video and audio only the size of the track being downloaded is known.
   */
  progress: number;
}

/** What the header says about the unfinished downloads and those that failed since the start. */
export function situationOf(
  active: readonly DownloadRow_Serialize[],
  failed: number,
  analyzing: boolean,
): Situation {
  let running = 0;
  let speed = 0;
  let missing = 0;
  let sizesKnown = true;
  let progress = 0;
  for (const row of active) {
    progress += row.progress ?? 0;
    if (row.status === "postprocessing" || row.status === "analyzing") running++;
    if (row.status !== "downloading") continue;
    running++;
    speed += row.speedBps ?? 0;
    if (row.bytesTotal === null) sizesKnown = false;
    else missing += Math.max(0, row.bytesTotal - (row.bytesDone ?? 0));
  }
  const waiting = active.length - running;
  return {
    mood: analyzing ? "look" : running > 0 ? "work" : failed > 0 ? "need" : "idle",
    running,
    waiting,
    failed,
    speedBps: speed > 0 ? speed : null,
    etaS: speed > 0 && sizesKnown ? missing / speed : null,
    progress: active.length > 0 ? progress / active.length : 0,
  };
}
