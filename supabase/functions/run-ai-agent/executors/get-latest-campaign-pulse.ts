import { loadPulseCacheRows } from "./pulse-cache-rows.ts";
import { loadPulseManualOverrides } from "./pulse-manual-overrides.ts";
import { pulseTableLines } from "./pulse-table-lines.ts";
import type { GetLatestCampaignPulseArgs } from "./pulse-inputs.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { expandSnapshotsToGoalRows } from "../../_shared/campaign-pulse.ts";
import { buildPulseDashboardAbsoluteUrl } from "../../_shared/campaign-pulse.ts";
import { countPulseStatuses } from "../../_shared/campaign-pulse.ts";
import { pulseRowHasNoRecentClientCall } from "../../_shared/pulse/client-call.ts";
import { loadPulseCriticalIssues } from "./pulse-critical-issues.ts";
import { buildPulseWhatsAppDigest } from "../../_shared/campaign-pulse.ts";
import { pulseSurfacePrefersWhatsAppDigest } from "../../_shared/campaign-pulse.ts";
import { filterPulseRowsByClientIds } from "../../_shared/campaign-pulse.ts";
import { resolvePulseCampaignerScope } from "./pulse-campaigner-scope.ts";
import { buildPulseDetailReport } from "../pulse-detail/report.ts";

const DIGEST_INSTRUCTIONS =
  "בוואטסאפ החזירי את whatsapp_digest כלשונו בלבד, מהשורה הראשונה ועד הקישור לדשבורד, בלי לקצר, לסכם או להשמיט לקוח או קמפיין. אסור טבלת Markdown ואסור להוסיף שורות שלא בפלט. אל תריצי כלי חי נוסף אלא אם המשתמש ביקש במפורש נתונים חיים/רענון או ניתוח עמוק ללקוח ספציפי.";

/** A scheduled task has nobody reading its answer, so the digest must go out by a send tool. */
const TASK_DIGEST_INSTRUCTIONS =
  "זו משימה מתוזמנת: אף אחד לא קורא את התשובה שלך. אם המשימה מבקשת לשלוח את הדופק למישהו, קראי ל-send_whatsapp_to_staff עם whatsapp_digest כלשונו, בלי לקצר, לסכם או להשמיט לקוח או קמפיין, ורק אחר כך המשיכי לנמען הבא. סיימי רק אחרי שכל הנמענים קיבלו. אם המשימה לא מבקשת לשלוח, החזירי את whatsapp_digest כלשונו. אסור טבלת Markdown ואסור להמציא נתונים.";

/** Preserves the existing get_latest_campaign_pulse executor and side-effect order. */
export async function executeGetLatestCampaignPulse(
  args: GetLatestCampaignPulseArgs,
  context: ToolExecutionContext,
) {
  const { supabase, tenantId, surface, accessibleTenantIds } = context;

  const campaignerScope = await resolvePulseCampaignerScope(args, context);
  if (campaignerScope && "error" in campaignerScope) {
    return campaignerScope;
  }
  const cachedRows = await loadPulseCacheRows(args, context);
  const normalizedRows = campaignerScope
    ? filterPulseRowsByClientIds(cachedRows, campaignerScope.clientIds)
    : cachedRows;
  const goalRows = expandSnapshotsToGoalRows(
    normalizedRows.map((row) => ({
      ...row,
      client_name: row.client_name,
      agency_name: row.agency_name,
    })),
  );
  const pulseClientIds = normalizedRows
    .map((row) => row.client_id)
    .filter(Boolean);
  const manualOverrides = await loadPulseManualOverrides(
    supabase,
    tenantId,
    pulseClientIds,
  );
  const tableLines = pulseTableLines(goalRows, normalizedRows);
  const { data: tenantRow } = await supabase
    .from("tenants")
    .select("slug")
    .eq("id", tenantId)
    .maybeSingle();
  const tenantSlug = tenantRow?.slug || tenantId;
  const dashboardUrl = buildPulseDashboardAbsoluteUrl(tenantSlug);
  const statusCounts = countPulseStatuses(goalRows);
  const noRecentClientCallCount = normalizedRows.filter(
    pulseRowHasNoRecentClientCall,
  ).length;
  const criticalIssues = await loadPulseCriticalIssues(
    supabase,
    accessibleTenantIds,
    normalizedRows,
  );
  const detailTitle = pulseDetailTitle(args, context, campaignerScope);
  const whatsappDigest = !normalizedRows.length
    ? null
    : detailTitle !== undefined
      ? buildPulseDetailReport(normalizedRows, {
          title: detailTitle,
          dashboardUrl,
          criticalIssues,
        })
      : buildPulseWhatsAppDigest(normalizedRows, dashboardUrl, criticalIssues);
  const preferDigest = pulseSurfacePrefersWhatsAppDigest(surface);
  if (!normalizedRows.length) {
    return {
      data_source: "deterministic_campaign_pulse_cache",
      external_api_called: false,
      ai_used_to_calculate: false,
      auto_refreshed: false,
      count: 0,
      freshness: null,
      status_counts: statusCounts,
      no_recent_client_call_count: 0,
      dashboard_url: dashboardUrl,
      whatsapp_digest: null,
      rows: preferDigest ? undefined : [],
      formatted_markdown: null,
      instructions_to_agent:
        "לא נמצא Snapshot שמור. אמרי שאין בדיקת דופק זמינה. אסור ליצור בדיקה חדשה, להריץ כלי חלופי או להמציא נתונים.",
    };
  }
  if (preferDigest) {
    // WhatsApp / agent-task: short digest only — never hand the model a full table to paste.
    return {
      data_source: "deterministic_campaign_pulse_cache",
      external_api_called: false,
      ai_used_to_calculate: false,
      auto_refreshed: false,
      count: goalRows.length,
      freshness: normalizedRows[0]?.calculated_at || null,
      status_counts: statusCounts,
      no_recent_client_call_count: noRecentClientCallCount,
      dashboard_url: dashboardUrl,
      whatsapp_digest: whatsappDigest,
      formatted_markdown: null,
      instructions_to_agent:
        surface === "task" ? TASK_DIGEST_INSTRUCTIONS : DIGEST_INSTRUCTIONS,
    };
  }
  return {
    data_source: "deterministic_campaign_pulse_cache",
    external_api_called: false,
    ai_used_to_calculate: false,
    auto_refreshed: false,
    count: normalizedRows.length,
    freshness: normalizedRows[0]?.calculated_at || null,
    status_counts: statusCounts,
    no_recent_client_call_count: noRecentClientCallCount,
    dashboard_url: dashboardUrl,
    whatsapp_digest: whatsappDigest,
    manual_overrides: manualOverrides,
    rows: normalizedRows,
    formatted_markdown: tableLines.join("\n"),
    instructions_to_agent:
      "status משקף ביצועי קמפיין ונתונים בלבד. היעדר שיחה מתועדת עם הלקוח מופיע בנפרד ב-no_recent_client_call וב-no_recent_client_call_count, ואינו הופך לקוח ל'תשומת לב'. בדשבורד הפנימי אפשר להציג את formatted_markdown. בוואטסאפ — רק whatsapp_digest (סיכום + קישור), בלי טבלה. אל תריצי כלי חי נוסף אלא אם המשתמש ביקש במפורש נתונים חיים/רענון או ניתוח עמוק. אם manual_overrides לא ריק — קראי את reason של כל תיקון ידני: זה feedback מקצועי על מתי האלגוריתם מגזים/מפחית. אל תתעלמי ממנו בדיונים על סיווג לקוחות; אל תשני snapshot בעצמך.",
  };
}

/**
 * The title of the detailed answer (the dashboard's client cards), or
 * undefined for the short digest. A pulse for one campaigner, one client, or a
 * campaigner asking for their own clients gets the detailed answer.
 */
function pulseDetailTitle(
  args: GetLatestCampaignPulseArgs,
  { callerCampaignerId, bypassCampaignerScope }: ToolExecutionContext,
  campaignerScope: { campaignerName: string } | null,
): string | null | undefined {
  if (campaignerScope) {
    return campaignerScope.campaignerName;
  }
  if (args.client_id || args.client_name) {
    return null;
  }
  return callerCampaignerId && !bypassCampaignerScope ? null : undefined;
}
