type Row = Record<string, unknown>;

export const USER_ID = "user-1";

export const TENANT_ID = "tenant-own";

export const OTHER_TENANT = "tenant-other";

/** A table row. */
function table(id: string, extra: Row): Row {
  return { id, name: id, integration_type: "simple", ...extra };
}

/** Tables in our tenant, a shared agency's, an owned agency's and by client. */
export function tenantTables(): Record<string, Array<Row>> {
  return {
    tenant_users: [{ user_id: USER_ID, tenant_id: TENANT_ID }],
    agency_tenant_access: [
      { accessing_tenant_id: TENANT_ID, agency_id: "ag-shared" },
    ],
    agencies: [
      { id: "ag-own", tenant_id: TENANT_ID },
      { id: "ag-shared", tenant_id: OTHER_TENANT },
    ],
    clients: [
      { id: "cl-own", agency_id: "ag-own" },
      { id: "cl-x", agency_id: "ag-x" },
    ],
    crm_tables: [
      table("own", { tenant_id: TENANT_ID, client_id: "cl-own" }),
      table("legacy", {
        tenant_id: TENANT_ID,
        integration_settings: { clientId: "cl-own" },
      }),
      table("shared", { tenant_id: OTHER_TENANT, agency_id: "ag-shared" }),
      table("owned-foreign", { tenant_id: OTHER_TENANT, agency_id: "ag-own" }),
      table("by-client", { tenant_id: OTHER_TENANT, client_id: "cl-own" }),
      table("stranger", { tenant_id: OTHER_TENANT, client_id: "cl-x" }),
    ],
  };
}
