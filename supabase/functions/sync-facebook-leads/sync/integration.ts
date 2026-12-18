import type { Tables } from "../../_shared/database.types.ts";
import { integrationToken } from "../integrations/token.ts";
import { syncForm } from "./form.ts";
import type { FormMapping } from "./lead-record.ts";
import type { SyncRun } from "./run.ts";

/** The forms to sync: the requested one (with its mapping, or none), else every mapped form. */
function formsToProcess(
  run: SyncRun,
  formMappings: Record<string, FormMapping>,
): Array<[string, FormMapping]> {
  if (run.formId) {
    return [[run.formId, formMappings[run.formId] || {}]];
  }
  return Object.entries(formMappings);
}

/** Syncs every form of one integration; a form that fails is recorded and the rest go on. */
export async function syncIntegration(
  run: SyncRun,
  integration: Tables<"tenant_integrations">,
): Promise<void> {
  const settings = integration.settings as {
    form_mappings?: Record<string, FormMapping>;
  } | null;
  const accessToken = await integrationToken(run.db, integration);
  if (!accessToken) {
    run.errors.push(`Integration ${integration.id}: No access token`);
    return;
  }

  for (const [formId, formMapping] of formsToProcess(
    run,
    settings?.form_mappings || {},
  )) {
    try {
      await syncForm(
        run,
        integration.tenant_id,
        accessToken,
        formId,
        formMapping,
      );
    } catch (formError) {
      console.error("Error processing form", formId, ":", formError);
      run.errors.push(
        `Form ${formId}: ${formError instanceof Error ? formError.message : "Unknown error"}`,
      );
    }
  }
}
