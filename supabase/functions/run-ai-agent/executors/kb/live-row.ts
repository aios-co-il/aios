import type { DbClient } from "../../../_shared/supabase-clients.ts";

/**
 * Live source row behind a Carmen memory pointer. Only tables of the generated schema
 * are read; anything else (including the mapped "seo_reports", which does not exist)
 * yields null, as the failed lookup did before.
 */
export async function loadKbLiveRow(
  supabase: DbClient,
  table: string,
  id: string | null,
  tenantIds: Array<string>,
): Promise<unknown> {
  switch (table) {
    case "clients":
      // tenant-scope: memory pointer reads retain the source row ID and caller-resolved tenant set (AIO-95).
      return (
        await supabase
          .from("clients")
          .select("*")
          .filter("id", "eq", id)
          .in("tenant_id", tenantIds)
          .throwOnError()
          .maybeSingle()
      ).data;
    case "campaigners":
      // tenant-scope: memory pointer reads retain the source row ID and caller-resolved tenant set (AIO-95).
      return (
        await supabase
          .from("campaigners")
          .select("*")
          .filter("id", "eq", id)
          .in("tenant_id", tenantIds)
          .throwOnError()
          .maybeSingle()
      ).data;
    case "tasks":
      // tenant-scope: memory pointer reads retain the source row ID and caller-resolved tenant set (AIO-95).
      return (
        await supabase
          .from("tasks")
          .select("*")
          .filter("id", "eq", id)
          .in("tenant_id", tenantIds)
          .throwOnError()
          .maybeSingle()
      ).data;
    case "chat_messages":
      // tenant-scope: memory pointer reads retain the source row ID and caller-resolved tenant set (AIO-95).
      return (
        await supabase
          .from("chat_messages")
          .select("*")
          .filter("id", "eq", id)
          .in("tenant_id", tenantIds)
          .throwOnError()
          .maybeSingle()
      ).data;
    case "leads":
      // tenant-scope: memory pointer reads retain the source row ID and caller-resolved tenant set (AIO-95).
      return (
        await supabase
          .from("leads")
          .select("*")
          .filter("id", "eq", id)
          .in("tenant_id", tenantIds)
          .throwOnError()
          .maybeSingle()
      ).data;
    default:
      return null;
  }
}
