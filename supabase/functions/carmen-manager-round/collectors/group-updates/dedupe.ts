/**
 * Drops digest items already on the card: an item whose words are contained
 * in, or mostly shared with, one of today's entries (any source), and a
 * weekly update when a person already wrote the week's one. The
 * card line is what gets written, so after a drop it is rebuilt from the
 * card events kept; a digest left with no card event has nothing new for the
 * card and is not material.
 */
import type { CardEntry } from "./card-entries.ts";
import { clamp } from "./clamp.ts";
import {
  cardEvents,
  type Digest,
  type DigestItem,
  MAX_UPDATE_CHARS,
} from "./digest.ts";

/** Share of an item's words an entry must hold for the item to be known. */
const KNOWN_OVERLAP = 0.6;

/** The digest without the known items, and how many were dropped. */
export function dropKnownItems(
  digest: Digest,
  card: {
    today: Array<CardEntry>;
    /** Whether a person already wrote the week of this weekly update. */
    weeklyUpdateKnown: (item: DigestItem) => boolean;
  },
): { digest: Digest; dropped: number } {
  const known = card.today.map((entry) => words(entry.content));
  const items = digest.items.filter(
    (item) =>
      !(item.type === "weekly_update" && card.weeklyUpdateKnown(item)) &&
      !known.some((entry) => isCovered(words(item.text), entry)),
  );
  const dropped = digest.items.length - items.length;
  if (!dropped) {
    return { digest, dropped };
  }
  const events = cardEvents(items);
  return {
    digest: {
      material: digest.material && events.length > 0,
      update_text: clamp(
        events.map((item) => item.text).join("; "),
        MAX_UPDATE_CHARS,
      ),
      items,
    },
    dropped,
  };
}

/** True when most of the words of `text` appear in `source`. */
export function isMostlyIn(text: string, source: string): boolean {
  return isCovered(words(text), words(source));
}

/** True when most of the item's words appear in the entry. */
function isCovered(item: Set<string>, entry: Set<string>): boolean {
  if (!item.size) {
    return true;
  }
  const shared = [...item].filter((word) => entry.has(word)).length;
  return shared / item.size >= KNOWN_OVERLAP;
}

/** The distinct words of a text, without punctuation or a leading ה/ו/ש. */
function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((word) => word.length > 1)
      .map((word) => word.replace(/^[והש](?=\p{L}{2,})/u, "")),
  );
}
