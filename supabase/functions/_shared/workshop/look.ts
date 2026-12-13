/**
 * The look of a project: the pictures the user gave as reference, a written style bible (character,
 * wardrobe, setting, palette, rendering) and the approved first frame. Every picture of the project
 * is generated from the same look, so scenes stay in one style with one character.
 */
import { parsePublicHttpUrl } from "./public-url.ts";

export const MAX_USER_REFERENCES = 4;
const MAX_BIBLE_CHARS = 1500;
const MAX_FILM_CHARS = 800;
const KEY = "workshop_look";

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const isHttps = (value: unknown): value is string =>
  typeof value === "string" && /^https:\/\/\S+$/i.test(value.trim());

const urlsFrom = (value: unknown): Array<string> =>
  (Array.isArray(value) ? value : [])
    .map((entry) => (typeof entry === "string" ? entry : asRecord(entry).url))
    .filter(isHttps)
    .map((url) => (url as string).trim());

/**
 * A scene's own reference picture (meta.reference_url, e.g. the skin Carmen wears in that scene):
 * an https address on a public host, as the project's reference_urls are (a project asset or a
 * link the user gave). Null for anything else, so such a scene keeps the project's look.
 */
export function sceneReferenceUrl(value: unknown): string | null {
  if (!isHttps(value)) {
    return null;
  }
  const url = value.trim();
  if (url.length > 2000) {
    return null;
  }
  const parsed = parsePublicHttpUrl(url);
  return parsed?.protocol === "https:" ? url : null;
}

export interface ProjectLook {
  references: Array<string>;
  bible: string;
  /** How the film feels: style, pace, narration voice, music mood, who speaks on camera. */
  film: string;
  anchorUrl: string | null;
  engine: string | null;
}

export function lookOf(payload: Record<string, unknown>): ProjectLook {
  const stored = asRecord(payload[KEY]);
  const references = [
    ...new Set([
      ...urlsFrom(stored.references),
      ...urlsFrom(payload.style_references),
      ...urlsFrom(payload.asset_references),
    ]),
  ].slice(0, MAX_USER_REFERENCES);
  return {
    references,
    bible: typeof stored.bible === "string" ? stored.bible : "",
    film: typeof stored.film === "string" ? stored.film : "",
    anchorUrl: isHttps(stored.anchor_url) ? stored.anchor_url : null,
    engine:
      typeof stored.engine === "string" && stored.engine ? stored.engine : null,
  };
}

/**
 * Folds reference urls and a style bible from tool arguments into the project payload. New
 * references are kept ahead of older ones; a new bible replaces the old one.
 */
export function withLook(
  payload: Record<string, unknown>,
  input: {
    reference_urls?: unknown;
    style_bible?: unknown;
    film_brief?: unknown;
    engine?: unknown;
  },
  extra: { anchorUrl?: string | null } = {},
): { payload: Record<string, unknown>; changed: boolean } {
  const stored = asRecord(payload[KEY]);
  const incoming = urlsFrom(input.reference_urls);
  const bible =
    typeof input.style_bible === "string" && input.style_bible.trim()
      ? input.style_bible.trim().slice(0, MAX_BIBLE_CHARS)
      : null;
  const film =
    typeof input.film_brief === "string" && input.film_brief.trim()
      ? input.film_brief.trim().slice(0, MAX_FILM_CHARS)
      : null;
  const anchorChanged =
    extra.anchorUrl !== undefined &&
    (extra.anchorUrl ?? null) !== (stored.anchor_url ?? null);
  const engine =
    typeof input.engine === "string" && input.engine.trim()
      ? input.engine.trim()
      : null;
  const engineChanged = engine !== null && engine !== (stored.engine ?? null);
  if (
    incoming.length === 0 &&
    !bible &&
    !film &&
    !anchorChanged &&
    !engineChanged
  ) {
    return { payload, changed: false };
  }
  const references = [
    ...new Set([...incoming, ...urlsFrom(stored.references)]),
  ].slice(0, MAX_USER_REFERENCES);
  const next: Record<string, unknown> = {
    ...stored,
    references,
    ...(bible ? { bible } : {}),
    ...(film ? { film } : {}),
    ...(engine ? { engine } : {}),
  };
  if (extra.anchorUrl !== undefined) {
    if (extra.anchorUrl) {
      next.anchor_url = extra.anchorUrl;
    } else {
      delete next.anchor_url;
    }
  }
  return { payload: { ...payload, [KEY]: next }, changed: true };
}
