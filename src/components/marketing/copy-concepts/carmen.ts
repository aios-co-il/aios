import {
  asRecord,
  type CopyConcept,
  emptyConcept,
  extractCopyKey,
  FIELD_ALIASES,
} from "./copyConcept";
import { parseCopyConceptsFromPayload } from "./payload";

/** The concepts part of Carmen's output, without the marker or code fence. */
export function extractConceptsDocument(output: string): string {
  const marker = output.split(/---CONCEPTS---/i);
  const body = (
    marker.length > 1 ? marker.slice(1).join("---CONCEPTS---") : output
  ).trim();
  return body
    .replace(/^```(?:markdown|md|json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/** The concept field a label names, if any. */
function matchField(label: string): keyof CopyConcept | null {
  const normalized = label.trim().toLowerCase();
  for (const [field, aliases] of Object.entries(FIELD_ALIASES) as Array<
    [keyof typeof FIELD_ALIASES, Array<string>]
  >) {
    if (
      aliases.some(
        (alias) =>
          normalized === alias.toLowerCase() ||
          normalized.startsWith(`${alias.toLowerCase()} `),
      )
    ) {
      return field;
    }
  }
  return null;
}

/** Set a text field of the concept (never id or approval). */
function applyField(
  concept: CopyConcept,
  field: keyof CopyConcept,
  value: string,
) {
  if (field === "id" || field === "approved" || field === "approvedAt") {
    return;
  }
  concept[field] = value;
}

/** Up to five concepts from Carmen's output, read as JSON or as markdown. */
export function parseConceptsFromCarmen(output: string): Array<CopyConcept> {
  const document = extractConceptsDocument(output);
  const jsonBlock = document.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
  if (jsonBlock) {
    try {
      const parsed = JSON.parse(jsonBlock[0]) as unknown;
      const rows = Array.isArray(parsed)
        ? parsed
        : (asRecord(parsed)?.concepts ?? asRecord(parsed)?.copy_concepts);
      if (Array.isArray(rows)) {
        const fromJson = parseCopyConceptsFromPayload({ copy_concepts: rows });
        if (fromJson.length > 0) {
          return fromJson.slice(0, 5);
        }
      }
    } catch {
      // Fall through to markdown parser.
    }
  }

  const headingChunks = document
    .split(/^#{1,3}\s+/m)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const numberedChunks = document
    .split(/\n(?=\d+\s*[.)\-–])/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
  const source = headingChunks.length > 1 ? headingChunks : numberedChunks;
  const concepts: Array<CopyConcept> = [];

  for (const chunk of source) {
    const concept = emptyConcept();
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      continue;
    }
    const heading = lines[0]
      .replace(/^\d+\s*[.|)\-–]\s*/, "")
      .replace(/^\|\s*/, "")
      .trim();
    if (heading && !heading.includes(":")) {
      concept.name = heading.replace(/^שם[:\s]*/, "");
    }

    for (const line of lines.slice(concept.name === heading ? 1 : 0)) {
      const split = line.match(/^([^:]{2,24})\s*[:：]\s*(.+)$/);
      if (!split) {
        continue;
      }
      const field = matchField(split[1]);
      if (field) {
        applyField(concept, field, split[2].trim());
      }
    }

    if (concept.name || concept.bigIdea) {
      concept.name = concept.name || `קונספט ${concepts.length + 1}`;
      if (!concept.copyKey) {
        concept.copyKey = extractCopyKey(concept.copyAngle);
      }
      concepts.push(concept);
    }
  }

  return concepts.slice(0, 5);
}

/** The output format Carmen is asked to follow. */
export const CONCEPTS_OUTPUT_HINT = [
  "---CONCEPTS---",
  "### 1 | שם הקונספט",
  "רעיון: הרעיון הגדול במשפט אחד",
  "ויזואל: שפה ויזואלית, קומפוזיציה, צבע, טיפוגרפיה",
  "הוק: מה רואים בשנייה הראשונה",
  "קופי: אופציונלי — זווית טקסט בלבד; הקופי עצמו נכתב אחרי אישור הקונספט",
  "למה: למה זה ייצר גרפיקה מעניינת יותר מטקסט על רקע",
  "רפרנס: שם קמפיין קנוני או בלי",
].join("\n");
