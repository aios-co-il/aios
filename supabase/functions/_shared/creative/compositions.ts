import {
  CREATIVE_COMPOSITIONS,
  type CompositionId,
  type CompositionLayout,
} from "./compositions-catalog.ts";

const BY_ID = Object.fromEntries(
  CREATIVE_COMPOSITIONS.map((item) => [item.id, item]),
) as Record<CompositionId, CompositionLayout>;

export function isCompositionId(value: unknown): value is CompositionId {
  return typeof value === "string" && Object.hasOwn(BY_ID, value);
}

export function compositionById(id?: CompositionId | null): CompositionLayout {
  return (id && Object.hasOwn(BY_ID, id) && BY_ID[id]) || BY_ID.flush;
}

export const pickCompositionId = (
  seed: string,
  used: Iterable<CompositionId> = [],
  options?: { exclude?: Iterable<CompositionId> },
): CompositionId => {
  const usedSet = new Set(used);
  const excluded = new Set(options?.exclude ?? []);
  const available = CREATIVE_COMPOSITIONS.filter(
    (item) => !excluded.has(item.id),
  );
  const unused = available.filter((item) => !usedSet.has(item.id));
  const pool =
    unused.length > 0
      ? unused
      : available.length > 0
        ? available
        : CREATIVE_COMPOSITIONS;
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  }
  return pool[hash % pool.length].id;
};

/** Lead-gen board is opt-in from the editor — auto generation uses poster layouts. */
export const AUTO_COMPOSITION_EXCLUDE: Array<CompositionId> = ["offer"];

export const DEFAULT_COMPOSITION_ID: CompositionId = "flush";

export const pickVariationComposition = ({
  seed,
  used = [],
  lockedId,
}: {
  seed: string;
  used?: Iterable<CompositionId | undefined | null>;
  hasConcept?: boolean;
  lockedId?: CompositionId | null;
}): CompositionId => {
  if (lockedId) {
    return lockedId;
  }
  const taken = [...used].filter(isCompositionId);
  return pickCompositionId(seed, taken, { exclude: AUTO_COMPOSITION_EXCLUDE });
};

export const buildCompositionLock = (id?: CompositionId | null): string => {
  const selected = compositionById(id);
  if (selected.id === "offer") {
    return [
      "COMPOSITION LOCK — OFFER (לוח הצעה). Full-bleed photo only. Do not draw the template.",
      selected.prompt,
      "Forbidden in the PNG: white type column, diagonal cut, maroon/black footer, icon row, CTA pill, letters. Those are separate layers.",
      "A soft unoccupied pocket in the photo is OK. A drawn silhouette of the template is not.",
    ].join(" ");
  }
  return [
    `COMPOSITION LOCK — ${selected.id.toUpperCase()} (${selected.label}).`,
    selected.prompt,
    "This variation MUST look structurally different from the others. Do not reuse logo-top-right + top headline strip + bottom CTA pill.",
    "Project style references (if attached) lock grade, palette, and material — not layout and not faces.",
    "Logo must sit in a quiet pocket that does not overlap headline or CTA. Never default to a bottom-corner watermark. The app does not overlay the mark — paint it into the PNG.",
    "Build the still from several designed elements, not one stock photo with type on top.",
  ].join(" ");
};

export const layoutRectsOverlap = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;
