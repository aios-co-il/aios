import {
  asRecord,
  type CopyConcept,
  extractCopyKey,
  text,
} from "./copyConcept";

/** Read the stored concepts, dropping rows with neither name nor big idea. */
export function parseCopyConceptsFromPayload(
  payload: Record<string, unknown> | null | undefined,
): Array<CopyConcept> {
  const raw = payload?.copy_concepts;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.flatMap((value) => {
    const rec = asRecord(value);
    if (!rec) {
      return [];
    }
    const name = text(rec.name);
    const bigIdea = text(rec.bigIdea);
    if (!name && !bigIdea) {
      return [];
    }
    return [
      {
        ...rec,
        id: text(rec.id) || crypto.randomUUID(),
        name: name || "קונספט",
        bigIdea,
        visualLanguage: text(rec.visualLanguage),
        hook: text(rec.hook),
        copyAngle: text(rec.copyAngle),
        whyItWorks: text(rec.whyItWorks),
        reference: text(rec.reference),
        copyId: text(rec.copyId),
        copyKey:
          text(rec.copyKey) ||
          extractCopyKey(text(rec.copyAngle) || text(rec.copyKey)),
        approved: rec.approved === true,
        approvedAt: text(rec.approvedAt) || null,
      },
    ];
  });
}

/** Only the approved concepts. */
export function approvedCopyConcepts(
  concepts: Array<CopyConcept>,
): Array<CopyConcept> {
  return concepts.filter((concept) => concept.approved);
}

/** Concepts come first from a brief/title. Copy is written after approval. */
export type CopyConceptsGenerateBlock = "need_context";

/** Concepts can be generated once there is a title, brief, copy or a variation. */
export function copyConceptsGenerateGate(input: {
  title?: string;
  brief?: string;
  copyText?: string;
  variationCount?: number;
}): { canGenerate: boolean; block?: CopyConceptsGenerateBlock } {
  const hasContext =
    [input.title, input.brief, input.copyText].some(
      (value) => (value ?? "").trim().length > 0,
    ) || (input.variationCount ?? 0) > 0;
  if (!hasContext) {
    return { canGenerate: false, block: "need_context" };
  }
  return { canGenerate: true };
}

/** Add incoming concepts whose (case-insensitive) name is new. */
export function appendCopyConcepts(
  existing: Array<CopyConcept>,
  incoming: Array<CopyConcept>,
): Array<CopyConcept> {
  const names = new Set(
    existing
      .map((concept) => concept.name.trim().toLowerCase())
      .filter(Boolean),
  );
  const fresh = incoming.filter((concept) => {
    const name = concept.name.trim().toLowerCase();
    if (!name || names.has(name)) {
      return false;
    }
    names.add(name);
    return true;
  });
  return [...existing, ...fresh];
}
