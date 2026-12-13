import { toolInputObjectSchema } from "../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../tool-input-schemas.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { assertCallerCanAccessClient } from "../../_shared/auth-helpers.ts";
import { listVerifyTables } from "../verify-tables.ts";
import { verifyReportVsMeta } from "../verify-report-vs-meta.ts";

type VerifyReportVsMetaArgs = {
  client_id?: string;
  agency_name?: string;
  days?: number;
};

/** Preserves the existing verify_report_vs_meta executor and side-effect order. */
export async function executeVerifyReportVsMeta(
  args: VerifyReportVsMetaArgs,
  context: ToolExecutionContext,
) {
  const input = verifyReportVsMetaInputSchema.parse(args);

  const { supabase, accessibleTenantIds, isManagerRole, callerScope } = context;

  if (input.client_id ?? "") {
    await assertCallerCanAccessClient(
      supabase,
      input.client_id ?? "",
      callerScope,
    );
  } else if (!isManagerRole) {
    throw new Error("בדיקה לכל הלקוחות זמינה למנהלים בלבד — העבירי client_id");
  }
  const days = Math.min(Math.max(Number(args.days) || 7, 1), 30);
  const tables = await listVerifyTables(supabase, {
    tenantIds: accessibleTenantIds,
    clientId: (input.client_id ?? "") || null,
    agencyName: input.agency_name || null,
  });
  if (!tables.length) {
    return {
      checked: 0,
      note: "לא נמצא דוח פייסבוק פעיל עם חשבון מודעות בסקופ",
    };
  }
  return await verifyReportVsMeta({
    db: supabase,
    tables,
    days,
    now: new Date(),
    fallbackTenantIds: accessibleTenantIds.slice(0, 1),
  });
}

/** Fields consumed by verifyReportVsMeta; parse once before executing the tool. */
const verifyReportVsMetaInputSchema = toolInputObjectSchema.pipe(
  z.object({
    client_id: z.union([z.string(), z.number().transform(String)]).optional(),
    agency_name: optionalToolTextSchema,
  }),
);
