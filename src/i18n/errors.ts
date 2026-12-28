import type { Language } from "@/bindings";
import italian from "./errors.it.json";

const PLACEHOLDER = /\{\w+\}/;

/**
 * Text of a backend error in the UI language. The backend writes its messages in English; the table
 * (shared with the Windows notifications, `src-tauri/src/texts.rs`) has at most one `{placeholder}`
 * per message. A message that is not in the table stays as it is.
 */
export function errorText(message: string, language: Language): string {
  if (language !== "it") return message;
  const table: Record<string, string> = italian;
  const exact = table[message];
  if (exact !== undefined) return exact;
  for (const [english, translation] of Object.entries(table)) {
    const [start, end] = english.split(PLACEHOLDER);
    if (start === undefined || end === undefined) continue;
    if (
      message.length > start.length + end.length &&
      message.startsWith(start) &&
      message.endsWith(end)
    ) {
      const value = message.slice(start.length, message.length - end.length);
      return translation.replace(PLACEHOLDER, () => value);
    }
  }
  return message;
}
