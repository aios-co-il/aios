/** Which shared memory items go into a prompt of limited length, and how much of each. Pure. */
import {
  groupOf,
  type SharedMemoryGroup,
  type SharedMemoryItem,
} from "./shared-memory-groups.ts";

/** Keys of lasting items about the user: rules, preferences, people, and what they asked to remember. */
const STANDING_KEY = /^(rules?|prefs?|people|said)\./;

// A stale item only has to say what to look up; a cut item still says what it is about.
const STALE_CHARS = 60;
const CUT_CHARS = 90;

type FitGroup = SharedMemoryGroup | "standing";

/** Who gets a line first when there is no room for all. */
const SHORT_FIRST: ReadonlyArray<FitGroup> = [
  "release",
  "daily",
  "standing",
  "open",
  "done",
  "medium",
  "short",
  "stale",
  "long",
];

/** The fields that decide how much of an item is shown. */
type BriefableItem = Pick<
  SharedMemoryItem,
  "scope" | "key" | "content" | "updated_at"
>;

/** An item as it goes into the prompt: whole, or with its content cut. */
export type FittedItem = { item: SharedMemoryItem; line: string };

/**
 * The items that fit in `maxChars`, in the order given. The release comes whole, then today's
 * checks in up to a third of the rest and the lasting rules in up to a third of what remains. Every
 * other item then gets a short line, in the order of SHORT_FIRST, so a few long ones never hide
 * the rest, and the room left gives lines back their full text. Stale work and background notes
 * stay short.
 */
export function fitSharedMemory(
  items: ReadonlyArray<SharedMemoryItem>,
  lineOf: (item: SharedMemoryItem) => string,
  maxChars: number,
  now: Date,
): Array<FittedItem> {
  const lines = new Map<SharedMemoryItem, string>();
  let used = 0;

  /** Gives each item this line, in place of the one it has, while the total stays within `limit`. */
  function take(
    candidates: ReadonlyArray<SharedMemoryItem>,
    textOf: (item: SharedMemoryItem) => string,
    limit: number,
  ) {
    for (const item of candidates) {
      const text = textOf(item);
      const before = lines.get(item);
      const added = text.length - (before === undefined ? -1 : before.length);
      if (used + added <= limit) {
        lines.set(item, text);
        used += added;
      }
    }
  }

  /** The item's short line. */
  function shortLine(item: SharedMemoryItem): string {
    return lineOf(clipItem(briefItem(item, now), CUT_CHARS));
  }

  /** The item's longest line. */
  function fullLine(item: SharedMemoryItem): string {
    return lineOf(briefItem(item, now));
  }

  const byGroup = Map.groupBy(items, (item) => fitGroupOf(item, now));
  take(byGroup.get("release") ?? [], fullLine, maxChars);
  take(byGroup.get("daily") ?? [], fullLine, used + (maxChars - used) / 3);
  take(byGroup.get("standing") ?? [], fullLine, used + (maxChars - used) / 3);
  for (const group of SHORT_FIRST) {
    const waiting = (byGroup.get(group) ?? []).filter(
      (item) => !lines.has(item),
    );
    take(waiting, shortLine, maxChars);
  }
  take(
    items.filter((item) => lines.has(item)),
    fullLine,
    maxChars,
  );

  return items.flatMap((item) => {
    const line = lines.get(item);
    return line === undefined ? [] : [{ item, line }];
  });
}

/** A lasting item about the user, rather than a note such as `research.<subject>`. */
export function isStandingRule(
  item: Pick<SharedMemoryItem, "scope" | "key">,
): boolean {
  return item.scope === "long" && STANDING_KEY.test(item.key);
}

/** The item with its content cut to `chars`, ending in "…" when something was cut. */
export function clipItem<T extends { content: string }>(
  item: T,
  chars: number,
): T {
  const content = item.content.replace(/\s+/g, " ").trim();
  return content.length <= chars
    ? item
    : { ...item, content: `${content.slice(0, chars - 1).trimEnd()}…` };
}

/** The item at the length it gets when there is room: stale work and background notes are cut. */
export function briefItem<T extends BriefableItem>(item: T, now: Date): T {
  const group = groupOf(item, now);
  if (group === "stale") {
    return clipItem(item, STALE_CHARS);
  }
  return group === "long" && !isStandingRule(item)
    ? clipItem(item, CUT_CHARS)
    : item;
}

/** The item's group, with the lasting rules apart from other lasting notes. */
function fitGroupOf(item: SharedMemoryItem, now: Date): FitGroup {
  return isStandingRule(item) ? "standing" : groupOf(item, now);
}
