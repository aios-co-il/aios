import {
  COPY_VARIATIONS_PER_CONCEPT,
  copiesForConcept,
  copyBlockLabel,
  hydrateCopyVariations,
  joinCopyVariations,
  linkConceptToGeneratedCopy,
  remapCopyVariationKeys,
  stampCopiesWithConcept,
} from "@/components/marketing/departments/creative/copyVariations";
import { conceptCopyCommand, conceptCopySystemAddon } from "./conceptPrompts";
import { copyPromptContext } from "./copyPrompts";
import { insertCopyAsset, persistCopyPayload } from "./copyItemWrites";
import type { CopyConcept } from "@/components/marketing/copyConcepts";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { type CopyAgentRequest, copyAgentBody } from "./copyAgent";
import { extractCopyDocument } from "./copyText";

/** run-ai-agent body that asks for copy variations for one concept. */
export function conceptCopyRequestBody(
  item: CopyItem,
  tenantId: string,
  view: SelectedCopy,
  concept: CopyConcept,
): CopyAgentRequest {
  const ctx = copyPromptContext(item, view);
  const existingTitles = [
    ...copiesForConcept(view.copyVariations, concept.id).map(
      (copy) => copy.headline || copy.angle || copyBlockLabel(copy),
    ),
    ...view.copyVariations.map((copy) => copy.headline),
  ].filter((title): title is string => Boolean(title));
  return copyAgentBody({
    commandText: conceptCopyCommand({ ...ctx, concept, existingTitles }),
    tenantId,
    clientId: item.client_id,
    systemAddon: conceptCopySystemAddon({ ...ctx, concept }),
  });
}

/** Adds the variations in Carmen's reply to the concept and returns how many were added. */
export async function saveConceptCopy(
  item: CopyItem,
  tenantId: string,
  view: SelectedCopy,
  concept: CopyConcept,
  output: string,
): Promise<number> {
  const incoming = hydrateCopyVariations(extractCopyDocument(output), []).slice(
    0,
    COPY_VARIATIONS_PER_CONCEPT,
  );
  if (incoming.length === 0) {
    throw new Error("לא הצלחתי לפענח קופי מהתשובה. נסו שוב.");
  }
  const remapped = stampCopiesWithConcept(
    remapCopyVariationKeys(incoming, view.copyVariations),
    concept,
  );
  const nextVariations = [...view.copyVariations, ...remapped];
  const nextText = joinCopyVariations(nextVariations);
  await persistCopyPayload(item, tenantId, {
    copy_variations: nextVariations,
    copy_text: nextText,
    copy_concepts: linkConceptToGeneratedCopy(
      view.concepts,
      concept.id,
      remapped,
    ),
  });
  await insertCopyAsset(item, tenantId, {
    type: "copy",
    content: nextText,
    meta: {
      source: "copy_from_concept",
      concept_id: concept.id,
      skin_slug: "copywriter",
    },
  });
  return remapped.length;
}
