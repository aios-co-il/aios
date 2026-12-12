import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TriggerKind } from "./triggerDefaults";
import type { TestRecord } from "./types";

interface RecordSource {
  key: string;
  table: "leads" | "clients" | "tasks";
  columns: string;
  searchColumn: string;
}

const SOURCES: Record<"lead" | "client" | "task", RecordSource> = {
  lead: {
    key: "leads-for-test",
    table: "leads",
    columns: "id, contact_name, phone, email, source, status, notes",
    searchColumn: "contact_name",
  },
  client: {
    key: "clients-for-test",
    table: "clients",
    columns: "id, contact_name, phone, email, status",
    searchColumn: "contact_name",
  },
  task: {
    key: "tasks-for-test",
    table: "tasks",
    columns: "id, title, description, status",
    searchColumn: "title",
  },
};

/** The tenant's latest 30 rows of one kind, filtered by the search text. */
function useRecords(
  source: RecordSource,
  tenantId: string | null | undefined,
  searchQuery: string,
  wanted: boolean,
  enabled: boolean,
) {
  return useQuery({
    queryKey: [source.key, tenantId, searchQuery],
    queryFn: async () => {
      if (!tenantId || !wanted) {
        return [];
      }
      let q = supabase
        .from(source.table)
        .select(source.columns)
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (searchQuery) {
        q = q.ilike(source.searchColumn, `%${searchQuery}%`);
      }
      const { data } = await q;
      return (data || []) as unknown as Array<TestRecord>;
    },
    enabled: !!tenantId && wanted && enabled,
  });
}

/** Leads, clients or tasks to pick a test record from, per the trigger kind. */
export function useTestRecords(
  kind: TriggerKind,
  tenantId: string | null | undefined,
  searchQuery: string,
  useExisting: boolean,
) {
  const args = [tenantId, searchQuery] as const;
  const leads = useRecords(
    SOURCES.lead,
    ...args,
    kind.isLeadTrigger,
    useExisting,
  );
  const clients = useRecords(
    SOURCES.client,
    ...args,
    kind.isClientTrigger,
    useExisting,
  );
  const tasks = useRecords(
    SOURCES.task,
    ...args,
    kind.isTaskTrigger,
    useExisting,
  );
  return kind.isLeadTrigger
    ? leads.data
    : kind.isClientTrigger
      ? clients.data
      : kind.isTaskTrigger
        ? tasks.data
        : [];
}
