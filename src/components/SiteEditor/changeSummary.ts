import { isRecord } from "./emptyValue";

/** One line per change between what visitors see and the draft, for the publish button. */
export function changeSummary(
  published: unknown,
  draft: unknown,
): Array<string> {
  if (published === null || published === undefined) {
    return ["מסמך חדש: יפורסם לראשונה"];
  }
  if (!isPage(published) || !isPage(draft)) {
    return same(published, draft) ? [] : ["שינויים במסמך"];
  }

  const before = new Map(
    published.sections.map((section) => [sectionId(section), section]),
  );
  const after = draft.sections.map(sectionId);
  const lines: Array<string> = [];

  for (const section of draft.sections) {
    const id = sectionId(section);
    const old = before.get(id);
    if (!old) {
      lines.push(`נוסף סקשן ${id}`);
    } else if (!same(old, section)) {
      lines.push(`שונה סקשן ${id}`);
    }
  }
  for (const id of before.keys()) {
    if (!after.includes(id)) {
      lines.push(`הוסר סקשן ${id}`);
    }
  }
  const kept = after.filter((id) => before.has(id));
  const oldOrder = [...before.keys()].filter((id) => after.includes(id));
  if (!same(kept, oldOrder)) {
    lines.push("סדר הסקשנים השתנה");
  }
  if (!same(published.seo, draft.seo)) {
    lines.push("כותרת ותיאור לגוגל");
  }
  return lines;
}

interface PageLike {
  seo: unknown;
  sections: Array<unknown>;
}

/** Whether a document is a page. */
function isPage(value: unknown): value is PageLike {
  return isRecord(value) && Array.isArray(value.sections);
}

/** A section's id. */
function sectionId(section: unknown): string {
  return isRecord(section) ? String(section.id) : "";
}

/** Whether two JSON values are equal. */
function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
