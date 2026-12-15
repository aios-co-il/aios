import type { VariantsField } from "@functions/_shared/site/fields.ts";
import { emptyValue, isRecord } from "./emptyValue";
import { moveItem } from "./moveItem";

/** The parts of a section the outline reads; the rest is edited through the schema form. */
export interface EditableSection extends Record<string, unknown> {
  id: string;
  type: string;
  hidden: boolean;
}

/** A page's sections, keeping only entries shaped like sections. */
export function sectionsOf(page: unknown): Array<EditableSection> {
  const sections =
    isRecord(page) && Array.isArray(page.sections) ? page.sections : [];
  return sections.filter(
    (section): section is EditableSection =>
      isRecord(section) &&
      typeof section.id === "string" &&
      typeof section.type === "string",
  );
}

/** The page with its sections replaced. */
export function withSections(
  page: unknown,
  sections: Array<EditableSection>,
): unknown {
  return { ...(isRecord(page) ? page : {}), sections };
}

/** An id not yet used on the page, built from `base`. */
export function freeId(sections: Array<EditableSection>, base: string): string {
  const used = new Set(sections.map((section) => section.id));
  for (let n = 2; ; n++) {
    const id = `${base}-${n}`;
    if (!used.has(id)) {
      return id;
    }
  }
}

/** The page's sections after one outline action. */
export const sectionActions = {
  move: (sections: Array<EditableSection>, index: number, offset: number) =>
    moveItem(sections, index, offset),
  toggleHidden: (sections: Array<EditableSection>, index: number) =>
    sections.map((section, at) =>
      at === index ? { ...section, hidden: !section.hidden } : section,
    ),
  duplicate: (sections: Array<EditableSection>, index: number) => {
    const source = sections[index];
    if (!source) {
      return sections;
    }
    const copy = {
      ...structuredClone(source),
      id: freeId(sections, source.id),
    };
    return [
      ...sections.slice(0, index + 1),
      copy,
      ...sections.slice(index + 1),
    ];
  },
  remove: (sections: Array<EditableSection>, index: number) =>
    sections.filter((_, at) => at !== index),
};

/** A new, empty section of `type`, with an id free on the page. */
export function newSection(
  sectionField: VariantsField,
  type: string,
  sections: Array<EditableSection>,
): EditableSection {
  const group = sectionField.variants[type];
  const base = isRecord(group)
    ? (emptyValue(group) as Record<string, unknown>)
    : {};
  return {
    ...base,
    type,
    hidden: false,
    id: freeId(sections, type.toLowerCase()),
  };
}
