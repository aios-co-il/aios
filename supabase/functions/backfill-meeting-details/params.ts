const MAX_LIMIT = 50;

/** The backfill's tenant, dry-run flag and page. */
export interface BackfillParams {
  tenantId: string;
  dryRun: boolean;
  limit: number;
  offset: number;
}

/** The request body's tenant, dry-run flag and page, or null without a tenant. */
export function parseParams(
  body: Record<string, unknown>,
): BackfillParams | null {
  if (typeof body.tenant_id !== "string" || !body.tenant_id) {
    return null;
  }
  const limit = Number(body.limit) || 20;
  return {
    tenantId: body.tenant_id,
    dryRun: body.dry_run !== false,
    limit: Math.min(Math.max(limit, 1), MAX_LIMIT),
    offset: Math.max(Number(body.offset) || 0, 0),
  };
}
