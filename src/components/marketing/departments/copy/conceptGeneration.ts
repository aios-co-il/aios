import {
  appendCopyConcepts,
  formatCopyConceptsForCreative,
  parseConceptsFromCarmen,
} from "@/components/marketing/copyConcepts";
import { conceptsCommand, conceptsSystemAddon } from "./conceptPrompts";
import { copyPromptContext } from "./copyPrompts";
import { insertCopyAsset, persistCopyPayload } from "./copyItemWrites";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { type CopyAgentRequest, copyAgentBody } from "./copyAgent";

/** run-ai-agent body that asks for new visual concepts for the project. */
export function conceptsRequestBody(
  item: CopyItem,
  tenantId: string,
  view: SelectedCopy,
): CopyAgentRequest {
  const ctx = copyPromptContext(item, view);
  return copyAgentBody({
    commandText: conceptsCommand({
      ...ctx,
      copies:
        view.approvedCopies.length > 0
          ? view.approvedCopies
          : view.copyVariations,
      existingNames: view.concepts
        .map((concept) => concept.name)
        .filter(Boolean),
    }),
    tenantId,
    clientId: item.client_id,
    systemAddon: conceptsSystemAddon(ctx),
  });
}

/** Adds the concepts in Carmen's reply to the project and returns how many were new. */
export async function saveGeneratedConcepts(
  item: CopyItem,
  tenantId: string,
  view: SelectedCopy,
  output: string,
): Promise<number> {
  const parsed = parseConceptsFromCarmen(output);
  if (parsed.length === 0) {
    throw new Error("לא הצלחתי לפענח קונספטים מהתשובה. נסו שוב.");
  }
  const nextConcepts = appendCopyConcepts(view.concepts, parsed);
  if (nextConcepts.length === view.concepts.length) {
    throw new Error("כרמן הציעה קונספטים שכבר יש. נסו שוב.");
  }
  await persistCopyPayload(item, tenantId, {
    copy_concepts: nextConcepts,
    copy_variations: view.copyVariations,
  });
  await insertCopyAsset(item, tenantId, {
    type: "brief",
    content: formatCopyConceptsForCreative(nextConcepts),
    meta: { source: "copy_concepts", skin_slug: "copywriter" },
  });
  return nextConcepts.length - view.concepts.length;
}
