import {
  approvedCopyConcepts,
  formatCopyConceptsForCreative,
  parseCopyConceptsFromPayload,
} from "@/components/marketing/copyConcepts";
import {
  approvedCopyVariations,
  hydrateCopyVariations,
  parseCopyVariationsFromPayload,
} from "@/components/marketing/departments/creative/copyVariations";
import {
  createCreativeProject,
  findCreativeStage,
  loadHandoffTarget,
  updateCreativeProject,
} from "./handoffSteps";
import {
  overlayCopyHandoffPayload,
  stampCopyPayloadAfterHandoff,
} from "@/components/marketing/copyHandoff";
import type { CopyItem } from "./types";
import type { SelectedCopy } from "./useSelectedCopy";
import { asText } from "./copyText";
import { supabase } from "@/integrations/supabase/client";

/** Sends the approved concepts to a creative project (the target, or a new one) and stamps the copy project. */
export async function runCopyHandoff(params: {
  item: CopyItem;
  tenantId: string;
  view: SelectedCopy;
  targetId: string | null;
}) {
  const { item, tenantId, targetId } = params;
  if (!item.client_id) {
    throw new Error("שייכו לקוח בהגדרות כדי להעביר לקריאייטיב");
  }
  const stage = await findCreativeStage(item.client_id, tenantId);
  const readyConcepts = readyForHandoff(item, params.view);
  const at = new Date().toISOString();
  const existing = targetId
    ? await loadHandoffTarget(tenantId, targetId)
    : null;
  const nextCreativePayload = overlayCopyHandoffPayload({
    existingPayload: existing?.payload ?? null,
    copyPayload: item.payload ?? {},
    copyItem: { id: item.id, title: item.title },
    concepts: params.view.concepts,
    approved: readyConcepts,
    at,
  });
  let creativeId = existing?.id ?? null;
  let creativeTitle = existing?.title ?? item.title;
  if (existing) {
    await updateCreativeProject(tenantId, existing.id, nextCreativePayload);
  } else {
    const created = await createCreativeProject({
      tenantId,
      clientId: item.client_id,
      pipelineId: stage.pipelineId,
      stageId: stage.creativeStageId,
      title: item.title,
      payload: nextCreativePayload,
    });
    creativeId = created.id;
    creativeTitle = created.title ?? item.title;
  }
  if (!creativeId) {
    throw new Error("לא הצלחתי לזהות את פרויקט הקריאייטיב");
  }
  const { error: stampError } = await supabase
    .from("marketing_work_items")
    .update({
      payload: stampCopyPayloadAfterHandoff(item.payload ?? {}, creativeId, at),
    })
    .eq("id", item.id)
    .eq("tenant_id", tenantId);
  if (stampError) {
    throw stampError;
  }
  await supabase.from("marketing_assets").insert({
    tenant_id: tenantId,
    item_id: creativeId,
    stage_id: existing?.current_stage_id ?? stage.creativeStageId,
    type: "brief",
    content: formatCopyConceptsForCreative(readyConcepts),
    meta: { source: "copy_handoff", skin_slug: "copywriter" },
  });
  return {
    mode: existing ? ("updated" as const) : ("created" as const),
    title: creativeTitle || item.title || "קריאייטיב",
  };
}

/** The project's approved concepts and copies; throws when the handoff is not ready. */
function readyForHandoff(item: CopyItem, view: SelectedCopy) {
  const readyConcepts = approvedCopyConcepts(
    parseCopyConceptsFromPayload(item.payload),
  );
  if (readyConcepts.length === 0) {
    throw new Error("אשרו לפחות קונספט אחד לפני ההעברה לקריאייטיב");
  }
  const readyCopies = approvedCopyVariations(
    hydrateCopyVariations(
      asText(item.payload?.copy_text),
      parseCopyVariationsFromPayload(item.payload),
    ),
  );
  if (view.copyVariations.length > 0 && readyCopies.length === 0) {
    throw new Error("אשרו לפחות וריאציית קופי אחת לפני ההעברה לקריאייטיב");
  }
  return readyConcepts;
}
