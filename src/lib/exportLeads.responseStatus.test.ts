import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { fetchAllLeadsForExport } from "./exportLeads.ts";

test("hiding blank and selected statuses keeps other leads returned by the server", async () => {
  const { query, statuses } = await exportStatuses("hide", ["other"]);

  expect(query).toEqual(["not.is.null", "not.in.(selected)"]);
  expect(statuses).toEqual(["other"]);
});

test("showing blank and selected statuses filters out other leads", async () => {
  const { statuses } = await exportStatuses("show", [
    null,
    "selected",
    "other",
  ]);

  expect(statuses).toEqual([null, "selected"]);
});

async function exportStatuses(
  mode: "show" | "hide",
  serverStatuses: Array<string | null>,
) {
  const query: Array<string> = [];
  const client = createClient<Database>("https://export.test", "test-key", {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: crypto.randomUUID(),
    },
    global: {
      async fetch(input) {
        const url = new URL(
          input instanceof Request ? input.url : input.toString(),
        );
        if (!url.pathname.endsWith("/leads")) {
          return Response.json([]);
        }

        query.push(...url.searchParams.getAll("response_status"));
        return Response.json(
          serverStatuses.map((response_status, index) => ({
            id: String(index),
            tenant_id: "tenant-1",
            response_status,
          })),
        );
      },
    },
  });

  const { leads } = await fetchAllLeadsForExport(client, {
    tenantId: "tenant-1",
    isOwner: true,
    filterResponseStatus: ["none", "selected"],
    responseStatusFilterMode: mode,
  });

  return { query, statuses: leads.map((lead) => lead.response_status) };
}
