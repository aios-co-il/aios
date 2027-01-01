import type { Database } from "@/integrations/supabase/types";

/** One message of the user's thread with a Claude project, newest first as the server sends it. */
export type ThreadMessage =
  Database["public"]["Functions"]["carmen_project_thread"]["Returns"][number];

/** Messages said one after the other in the same place. */
export type ThreadPart = {
  id: string;
  place: string;
  startedAt: string;
  messages: Array<ThreadMessage>;
};

const PLACES: Record<string, string> = {
  whatsapp: "וואטסאפ",
  app: "האפליקציה",
  call: "שיחה קולית",
  claude: "קלוד",
};

/** A pause after which a new part starts, so its time shows. */
const PAUSE_MS = 3 * 60 * 60_000;

/** The thread oldest first, in parts: a new one where the place changes or after a long pause. */
export function threadParts(
  newestFirst: ReadonlyArray<ThreadMessage>,
): Array<ThreadPart> {
  const parts: Array<ThreadPart> = [];
  for (const message of [...newestFirst].reverse()) {
    const part = parts.at(-1);
    const last = part?.messages.at(-1);
    const paused =
      last !== undefined &&
      Date.parse(message.created_at) - Date.parse(last.created_at) >= PAUSE_MS;

    if (part && last?.surface === message.surface && !paused) {
      part.messages.push(message);
    } else {
      parts.push({
        id: message.id,
        place: PLACES[message.surface] ?? message.surface,
        startedAt: message.created_at,
        messages: [message],
      });
    }
  }
  return parts;
}
