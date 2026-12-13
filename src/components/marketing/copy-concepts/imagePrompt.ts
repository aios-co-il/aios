import type { CopyConcept } from "./copyConcept";
import { findCopyConcept } from "./format";
import { approvedCopyConcepts, parseCopyConceptsFromPayload } from "./payload";

const CONCEPT_PHOTOGRAPH_CLOSER = [
  "CONCEPT PHOTOGRAPH — HARD LOCK. Photograph THIS scene (people, place, props, action). The still is the concept, not the slogan.",
  "Copy (headline / CTA) is TYPE painted on that photograph — words only. It never replaces the scene and never chooses a new metaphor.",
  "Do NOT restage the headline as a new situation. If the concept is a locked door, empty chair, crowd, or street, photograph THAT — not a person reading the headline, searching Google, or sitting in a chat UI unless that IS the hook.",
  "Do NOT invent a different metaphor. Do NOT flatten this into a generic lifestyle / product packshot unless the concept itself is a packshot.",
].join("\n");

export type ConceptPromptOptions = {
  /** Photograph only this approved concept. Other approved ideas are omitted. */
  primaryId?: string;
};

/** English image-model prompt. Must stay first in the generation request. */
export function formatCopyConceptsForImagePrompt(
  concepts: Array<CopyConcept>,
  options?: ConceptPromptOptions,
): string {
  if (concepts.length === 0) {
    return "";
  }
  const primary = findCopyConcept(concepts, options?.primaryId) ?? concepts[0];
  const lockToOne = Boolean(options?.primaryId);
  const extras = lockToOne
    ? []
    : concepts.filter((concept) => concept.id !== primary.id);
  const lines = [
    "MUST FOLLOW THIS APPROVED VISUAL CONCEPT. This block IS the photograph — subject, location, props, lighting, and the first-second hook.",
    "The slogan and headline do NOT choose the scene. Never replace this concept with a literal illustration of the copy.",
    CONCEPT_PHOTOGRAPH_CLOSER,
    "Build a cinematic advertising still around this idea — never a generic text-on-background graphic.",
    lockToOne &&
      "This is the ONLY concept for this still. Do not blend, swap, or borrow a different approved campaign idea.",
    primary.name && `Concept name: ${primary.name}`,
    primary.bigIdea &&
      `PHOTOGRAPH THIS SCENE (the entire still is this idea, not a pretty product photo): ${primary.bigIdea}`,
    primary.visualLanguage &&
      `Art direction / visual language: ${primary.visualLanguage}`,
    primary.hook &&
      `Narrative to stage — people, place, props, action: ${primary.hook}`,
    primary.copyAngle &&
      `Copy angle (words only — do not restage this as a new scene): ${primary.copyAngle}`,
    primary.whyItWorks &&
      `Why this concept works (keep this tension in the frame): ${primary.whyItWorks}`,
    primary.reference &&
      `Canonical campaign method to steal (not the slogan): ${primary.reference}`,
  ];
  if (extras.length > 0) {
    lines.push(
      "Additional approved concepts (keep the primary scene; borrow only supporting visual cues):",
    );
    lines.push(
      extras
        .map((concept, index) => {
          const detail = [concept.bigIdea, concept.visualLanguage, concept.hook]
            .filter(Boolean)
            .join(" — ");
          return `${index + 2}. ${concept.name}${detail ? `: ${detail}` : ""}`;
        })
        .join("\n"),
    );
  }
  return lines.filter(Boolean).join("\n");
}

/** True when the visual prompt is an approved-concept lock, not a freeform copy brief. */
export function isApprovedConceptPrompt(visualPrompt?: string | null): boolean {
  return /MUST FOLLOW THIS APPROVED VISUAL CONCEPT|CONCEPT PHOTOGRAPH — HARD LOCK/i.test(
    String(visualPrompt ?? ""),
  );
}

/** The image prompt: approved concepts first, else the stored visual prompt. */
export function resolveVisualPrompt(
  payload: Record<string, unknown> | null | undefined,
  concepts?: Array<CopyConcept>,
  options?: ConceptPromptOptions,
): string {
  const fromCaller = concepts?.length
    ? approvedCopyConcepts(concepts).length > 0
      ? approvedCopyConcepts(concepts)
      : concepts
    : [];
  const fromPayload = approvedCopyConcepts(
    parseCopyConceptsFromPayload(payload),
  );
  const storedApproved = parseCopyConceptsFromPayload({
    copy_concepts: payload?.approved_concepts,
  });
  const approved =
    fromCaller.length > 0
      ? fromCaller
      : storedApproved.length > 0
        ? storedApproved.map((concept) => ({ ...concept, approved: true }))
        : fromPayload;
  const live = formatCopyConceptsForImagePrompt(approved, options);
  if (live) {
    return live;
  }
  return typeof payload?.visual_prompt === "string"
    ? payload.visual_prompt.trim()
    : "";
}
