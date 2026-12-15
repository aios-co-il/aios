import type { CopyConcept } from "./copyConcept";

/** Approved concepts as Hebrew text for the copy writer. */
export function formatApprovedConceptsForCopy(
  concepts: Array<CopyConcept>,
): string {
  return concepts
    .map((concept, index) =>
      [
        `${index + 1}. ${concept.name}`,
        concept.bigIdea && `רעיון: ${concept.bigIdea}`,
        concept.hook && `הוק: ${concept.hook}`,
        concept.visualLanguage && `ויזואל: ${concept.visualLanguage}`,
        concept.whyItWorks && `למה זה עובד: ${concept.whyItWorks}`,
        concept.reference && `רפרנס: ${concept.reference}`,
        concept.copyAngle && `זווית: ${concept.copyAngle}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
/** Concepts as Hebrew text for the creative department. */
export function formatCopyConceptsForCreative(
  concepts: Array<CopyConcept>,
): string {
  return concepts
    .map((concept, index) =>
      [
        `${index + 1}. ${concept.name}`,
        concept.bigIdea && `רעיון גדול: ${concept.bigIdea}`,
        concept.visualLanguage && `שפה ויזואלית: ${concept.visualLanguage}`,
        concept.hook && `הוק / סצנה: ${concept.hook}`,
        concept.copyAngle && `קופי על הקונספט: ${concept.copyAngle}`,
        concept.copyKey && `וריאציית קופי משויכת: ${concept.copyKey}`,
        concept.whyItWorks && `למה זה עובד: ${concept.whyItWorks}`,
        concept.reference && `רפרנס: ${concept.reference}`,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
/** The concept with this id, if any. */
export function findCopyConcept(
  concepts: Array<CopyConcept>,
  id?: string | null,
): CopyConcept | undefined {
  if (!id) {
    return undefined;
  }
  return concepts.find((concept) => concept.id === id);
}

/** Prefer unused approved concepts, then rotate through the full list. */
export function pickConceptForBatchIndex(
  concepts: Array<CopyConcept>,
  index: number,
  usedConceptIds: Iterable<string> = [],
): CopyConcept | undefined {
  if (concepts.length === 0) {
    return undefined;
  }
  const used = new Set([...usedConceptIds].filter(Boolean));
  const unused = concepts.filter((concept) => !used.has(concept.id));
  const pool = unused.length > 0 ? unused : concepts;
  return pool[index % pool.length];
}
