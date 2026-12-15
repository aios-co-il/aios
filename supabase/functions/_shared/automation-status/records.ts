// The record a status action updates, and the event data a lead status change sends.

/** The lead column a status update writes. */
export function leadStatusUpdateColumns(
  statusField: string | null | undefined,
  status: string,
): Record<string, string> {
  if (statusField === "response_status") {
    return { response_status: status };
  }
  return { status };
}

/** The id of the record the event is about, by entity. */
export function resolveStatusRecordId(
  entity: string | undefined,
  data: Record<string, unknown> | null | undefined,
): string | null {
  const record = data || {};
  const pick = (...keys: Array<string>) => {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === "string" && value) {
        return value;
      }
    }
    return null;
  };
  if (entity === "task") {
    return pick("id", "task_id");
  }
  if (entity === "client") {
    return pick("id", "client_id");
  }
  return pick("id", "lead_id");
}

/** The table a status action updates, by entity. */
export function statusUpdateTable(
  entity: string | undefined,
): "leads" | "tasks" | "clients" {
  if (entity === "task") {
    return "tasks";
  }
  if (entity === "client") {
    return "clients";
  }
  return "leads";
}

/** The lead_status_changed event data for a lead. */
export function buildLeadStatusChangedData(input: {
  id: string;
  kind: "response_status" | "pipeline_stage";
  newStatus: string;
  oldStatus?: string | null;
  contact_name?: string | null;
  company_name?: string | null;
  phone?: string | null;
  email?: string | null;
  agency_id?: string | null;
  sales_person_id?: string | null;
  tenant_id?: string | null;
  agency_name?: string | null;
}) {
  return {
    id: input.id,
    lead_id: input.id,
    status: input.newStatus,
    new_status: input.newStatus,
    old_status: input.oldStatus || "",
    status_kind: input.kind,
    contact_name: input.contact_name || "",
    company_name: input.company_name || "",
    phone: input.phone || "",
    email: input.email || "",
    agency_id: input.agency_id ?? null,
    sales_person_id: input.sales_person_id ?? null,
    tenant_id: input.tenant_id ?? null,
    agency_name: input.agency_name || "",
  };
}
