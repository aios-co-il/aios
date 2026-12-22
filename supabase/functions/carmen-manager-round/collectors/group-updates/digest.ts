/**
 * What one group window says for the card: whether it is material, one
 * Hebrew line for the card and the items behind it. Parsed from the model's
 * JSON, with every field checked and clamped; anything else is no digest.
 * Only a card event makes it material: a meeting or call that was held, work
 * that was done, a decision of the client, or a weekly update nobody put on
 * the card (dedupe.ts). Single numbers during the week, short approvals and
 * answered questions have no item type, so they never do.
 */
import type { Json } from "../../../_shared/database.types.ts";
import { jsonObject, type JsonObject } from "../../../_shared/pulse/json.ts";
import { clamp } from "./clamp.ts";

/** The item types that belong on the client card. */
export const CARD_EVENT_TYPES = [
  "meeting",
  "work_done",
  "client_decision",
  "weekly_update",
] as const;

/** Every item type: the card events, then what is left to the chat collector (handoff.ts). */
export const DIGEST_ITEM_TYPES = [
  ...CARD_EVENT_TYPES,
  "request",
  "complaint",
] as const;

export type DigestItemType = (typeof DIGEST_ITEM_TYPES)[number];

/** A reported call or meeting: held, planned, or asked about (contact.ts). */
export const CONTACT_TENSES = ["past", "planned", "question"] as const;

export type ContactTense = (typeof CONTACT_TENSES)[number];

/** An item, with the transcript line (#n) of its message when the model named one. */
export type DigestItem = { type: DigestItemType; text: string; line?: number };

export type Digest = {
  material: boolean;
  update_text: string;
  items: Array<DigestItem>;
};

/** A card line and an item stay within this many characters (a group quote's limit). */
export const MAX_ITEM_CHARS = 200;
export const MAX_UPDATE_CHARS = 300;
const MAX_ITEMS = 8;

/** The model's JSON as a digest, or null when it is not one. */
export function parseDigest(raw: string | null): Digest | null {
  const value = parseJson(raw);
  if (!value || typeof value.material !== "boolean") {
    return null;
  }
  const parsed = (Array.isArray(value.items) ? value.items : []).flatMap(
    (item) => parseItem(item) ?? [],
  );
  // Card events first, so the limit never drops one for a request.
  const items = [...new Set([...cardEvents(parsed), ...parsed])].slice(
    0,
    MAX_ITEMS,
  );
  const updateText =
    typeof value.update_text === "string"
      ? clamp(value.update_text, MAX_UPDATE_CHARS)
      : "";
  return {
    material: value.material && !!updateText && cardEvents(items).length > 0,
    update_text: updateText,
    items,
  };
}

/** The items that belong on the client card. */
export function cardEvents(items: Array<DigestItem>): Array<DigestItem> {
  return items.filter((item) =>
    CARD_EVENT_TYPES.some((type) => type === item.type),
  );
}

/** One item with a known type and some text, or null. */
function parseItem(raw: Json): DigestItem | null {
  const item = jsonObject(raw);
  const type = DIGEST_ITEM_TYPES.find((known) => known === item?.type);
  const text =
    typeof item?.text === "string" ? clamp(item.text, MAX_ITEM_CHARS) : "";
  if (!type || !text) {
    return null;
  }
  const line = item?.line;
  return typeof line === "number" && Number.isInteger(line)
    ? { type, text, line }
    : { type, text };
}

/** The model's answer as a JSON object, or null. */
export function parseJson(raw: string | null): JsonObject | null {
  if (!raw) {
    return null;
  }
  try {
    return jsonObject(JSON.parse(raw));
  } catch {
    return null;
  }
}
