import { capabilityReport } from "../capabilities.ts";
import { type ToolContext } from "../tool-context.ts";
import { orgKeySettings } from "../../org-keys/key-settings.ts";

export async function workshopCheckConnections(ctx: ToolContext) {
  const { supabase, tenantId, deps } = ctx;
  const keys = await orgKeySettings(supabase, tenantId).catch(
    (error: Error) => error,
  );
  if (keys instanceof Error) {
    return { error: keys.message };
  }
  const report = capabilityReport(
    keys.settings,
    { openai: keys.source === "org" ? undefined : deps.envOpenAiKey },
    deps.videoConnections ? await deps.videoConnections() : {},
  );
  return {
    success: true,
    ...report,
    message:
      report.missing.length === 0
        ? "הכול מחובר: אפשר ליצור תמונות, סרטון, קריינות ומוזיקה."
        : `מה שחסר: ${report.missing.join("; ")}.`,
  };
}
