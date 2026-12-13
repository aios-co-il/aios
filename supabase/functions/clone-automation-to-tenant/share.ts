// Shares the automation into each target tenant as a read-only mirror
// (automation_shared_tenants), one result per target.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

export type ShareResult = {
  tenant_id: string;
  success: boolean;
  error?: string;
};

export type ShareContext = {
  admin: SupabaseClient;
  automationId: string;
  sourceTenantId: string;
  userId: string;
  isSuperAdmin: boolean;
  memberTenantIds: Set<unknown>;
};

/** Shares into one target tenant, or says why it may not. */
async function shareOne(
  ctx: ShareContext,
  targetTenantId: string,
): Promise<ShareResult> {
  if (targetTenantId === ctx.sourceTenantId) {
    return {
      tenant_id: targetTenantId,
      success: false,
      error: "Cannot share to source tenant",
    };
  }
  if (!ctx.isSuperAdmin && !ctx.memberTenantIds.has(targetTenantId)) {
    return {
      tenant_id: targetTenantId,
      success: false,
      error: "Not a member of target tenant",
    };
  }
  const { error: insErr } = await ctx.admin
    .from("automation_shared_tenants")
    .upsert(
      {
        automation_id: ctx.automationId,
        tenant_id: targetTenantId,
        shared_by: ctx.userId,
      },
      { onConflict: "automation_id,tenant_id" },
    );
  if (insErr) {
    return {
      tenant_id: targetTenantId,
      success: false,
      error: insErr.message,
    };
  }
  return { tenant_id: targetTenantId, success: true };
}

/** One result per target, in order. */
export async function shareToTargets(
  ctx: ShareContext,
  targetTenantIds: Array<string>,
): Promise<Array<ShareResult>> {
  const results: Array<ShareResult> = [];
  for (const targetTenantId of targetTenantIds) {
    try {
      results.push(await shareOne(ctx, targetTenantId));
    } catch (e: any) {
      results.push({
        tenant_id: targetTenantId,
        success: false,
        error: e?.message || "Unknown error",
      });
    }
  }
  return results;
}
