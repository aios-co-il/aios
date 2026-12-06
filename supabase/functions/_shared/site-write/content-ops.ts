/**
 * Edits to a document's content that the Claude/Carmen tools make (docs/site-cms-plan.md §3.7).
 * Pure functions: each returns new content and leaves validation to saveDraft, which refuses
 * content that fails its schema. A missing section is a SiteWriteError, so the tool says so.
 */
import { SiteWriteError } from "./editor.ts";

type Json = Record<string, unknown>;

interface Section extends Json {
  id: string;
  type: string;
  hidden: boolean;
  props: Json;
}

/** Whether `value` is a plain object (not a list or null). */
export function isPlainObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `changes` laid over `base`: objects merge key by key, anything else replaces. */
export function mergeDeep(base: unknown, changes: unknown): unknown {
  if (!isPlainObject(base) || !isPlainObject(changes)) {
    return changes;
  }
  const merged: Json = { ...base };
  for (const [key, value] of Object.entries(changes)) {
    merged[key] = mergeDeep(base[key], value);
  }
  return merged;
}

function sectionsOf(page: unknown): Array<Section> {
  const sections = isPlainObject(page) ? page.sections : undefined;
  return Array.isArray(sections) ? (sections as Array<Section>) : [];
}

function withSections(page: unknown, sections: Array<Section>): Json {
  return { ...(isPlainObject(page) ? page : {}), sections };
}

function replaceAt(
  sections: Array<Section>,
  index: number,
  next: Section,
): Array<Section> {
  return sections.map((section, at) => (at === index ? next : section));
}

function indexOf(sections: Array<Section>, id: string): number {
  const index = sections.findIndex((section) => section.id === id);
  if (index < 0) {
    throw new SiteWriteError(
      "not_found",
      `no section "${id}" on this page; ids: ${sections.map((s) => s.id).join(", ")}`,
    );
  }
  return index;
}

/** The page with `props` laid over one section's props; a key given replaces its value. */
export function updateSection(page: unknown, id: string, props: Json): Json {
  const sections = sectionsOf(page);
  const index = indexOf(sections, id);
  const section = sections[index];
  const next = { ...section, props: { ...section.props, ...props } };
  return withSections(page, replaceAt(sections, index, next));
}

/** The page with a section shown or hidden. */
export function hideSection(page: unknown, id: string, hidden: boolean): Json {
  const sections = sectionsOf(page);
  const index = indexOf(sections, id);
  return withSections(
    page,
    replaceAt(sections, index, { ...sections[index], hidden }),
  );
}

/** The page with one section moved to `toIndex` (clamped to the list). */
export function moveSection(page: unknown, id: string, toIndex: number): Json {
  const sections = sectionsOf(page);
  const index = indexOf(sections, id);
  const rest = sections.filter((_, at) => at !== index);
  const target = Math.max(0, Math.min(Math.trunc(toIndex), rest.length));
  return withSections(page, [
    ...rest.slice(0, target),
    sections[index],
    ...rest.slice(target),
  ]);
}

/** The page with a new section after `afterId`, or at the end; its id is unique on the page. */
export function addSection(
  page: unknown,
  section: { type: string; props: Json; id?: string },
  afterId?: string,
): { page: Json; id: string } {
  const sections = sectionsOf(page);
  const id = freeId(sections, section.id || section.type);
  const at = afterId ? indexOf(sections, afterId) + 1 : sections.length;
  const added: Section = {
    id,
    type: section.type,
    hidden: false,
    props: section.props,
  };
  return {
    page: withSections(page, [
      ...sections.slice(0, at),
      added,
      ...sections.slice(at),
    ]),
    id,
  };
}

function freeId(sections: Array<Section>, wanted: string): string {
  const taken = new Set(sections.map((section) => section.id));
  if (!taken.has(wanted)) {
    return wanted;
  }
  let n = 2;
  while (taken.has(`${wanted}-${n}`)) {
    n += 1;
  }
  return `${wanted}-${n}`;
}
