/** Project an accessible agency and its tenant label for the selector. */
export function mapAgencyRow(a: {
  id: string;
  name: string;
  tenant_id: string | null;
  tenants?: { name: string } | null;
}): AgencyOpt {
  return {
    id: a.id,
    name: a.name,
    tenant_id: a.tenant_id,
    tenant_name: a.tenants?.name,
  };
}

export interface AgencyOpt {
  id: string;
  name: string;
  tenant_id: string | null;
  tenant_name?: string;
  /** Tenants that reach this agency via agency_tenant_access (may differ from owner). */
  shared_with_tenant_ids?: Array<string>;
}
