import { create } from "zustand";
import type { DownloadId, DownloadStatus } from "@/bindings";

interface FlightLogState {
  /** Downloads that failed since the app started and are still failed. */
  failed: ReadonlySet<DownloadId>;
  /** Downloads added and completed since the app started: they only ever grow. */
  added: number;
  completed: number;
  noteAdded: () => void;
  noteStatus: (id: DownloadId, status: DownloadStatus) => void;
  noteRemoved: (id: DownloadId) => void;
}

function without(ids: ReadonlySet<DownloadId>, id: DownloadId): ReadonlySet<DownloadId> {
  if (!ids.has(id)) return ids;
  const next = new Set(ids);
  next.delete(id);
  return next;
}

/** What happened since the app started. Fed by `useDownloadEvents`, read by the header. */
export const useFlightLog = create<FlightLogState>((set) => ({
  failed: new Set(),
  added: 0,
  completed: 0,
  noteAdded: () => set((s) => ({ added: s.added + 1 })),
  noteStatus: (id, status) =>
    set((s) => ({
      failed: status === "error" ? new Set(s.failed).add(id) : without(s.failed, id),
      completed: status === "done" ? s.completed + 1 : s.completed,
    })),
  noteRemoved: (id) => set((s) => ({ failed: without(s.failed, id) })),
}));
