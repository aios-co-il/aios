import { createClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/integrations/supabase/types";
import type { LeadExportRecord, LeadExportStage } from "./exportLeads.ts";

type ExportTables = {
  leads: Array<LeadExportRecord>;
  lead_pipeline_stages: Array<LeadExportStage>;
  chat_contact_tags?: Array<
    Pick<Tables<"chat_contact_tags">, "id" | "lead_id" | "tag_id"> & {
      chat_tags: Pick<Tables<"chat_tags">, "name">;
    }
  >;
  lead_updates?: Array<
    Pick<
      Tables<"lead_updates">,
      "id" | "lead_id" | "user_id" | "content" | "created_at"
    >
  >;
};

export type OrdersByTable = Record<
  string,
  Array<{ column: string; ascending: boolean }>
>;

export function makeClient(
  tables: ExportTables,
  ordersByTable: OrdersByTable = {},
) {
  const rowsByTable: Record<string, ExportTables[keyof ExportTables]> = tables;
  return createClient<Database>("https://export.test", "test-key", {
    auth: {
      persistSession: false,
      storageKey: crypto.randomUUID(),
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      async fetch(input) {
        const url = new URL(input instanceof Request ? input.url : input);
        const table = url.pathname.split("/").pop() ?? "";
        const rows = rowsByTable[table] ?? [];
        const offset = Number(url.searchParams.get("offset") ?? 0);
        const limit = Number(url.searchParams.get("limit") ?? rows.length);
        const sorting = url.searchParams.get("order");
        ordersByTable[table] = sorting
          ? sorting.split(",").map((key) => {
              const [column, direction] = key.split(".");
              return { column, ascending: direction !== "desc" };
            })
          : [];
        return Response.json(rows.slice(offset, offset + limit));
      },
    },
  });
}
