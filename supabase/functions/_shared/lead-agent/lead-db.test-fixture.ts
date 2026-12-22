import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { resolved } from "../client-send/fake-guard-db.ts";
import type { Database } from "../database.types.ts";
import type { DbClient } from "../supabase-clients.ts";
import { fakeSupabaseHttp } from "../testing/fake-supabase-http.ts";
import { type Row, selectRows } from "../testing/fake-supabase-rows.ts";
import { LEAD } from "./lead-world.test-fixture.ts";

const URL_BASE = "http://lead-agent.test";

/**
 * The org's database over the shared in-memory Supabase, plus the two things the first message
 * depends on that it does not model: an UPDATE that filters and returns rows, and a head count.
 * `recipient` is what the client send guard's resolver says about every phone.
 */
export function leadWorld(
  tables: Record<string, Array<Row>>,
  recipient: Row = resolved("lead", [], { lead_id: LEAD }),
) {
  const http = fakeSupabaseHttp({
    supabaseUrl: URL_BASE,
    tables,
    stateful: true,
    rpc: {
      resolve_send_recipient: () => recipient,
      is_super_admin: () => false,
    },
  });
  async function answer(
    input: string | URL | Request,
    init: RequestInit = {},
  ): Promise<Response> {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1) ?? "";
    if (request.method === "PATCH") {
      const patch: Row = await request.json();
      const rows = matching(tables[table] ?? [], url.searchParams);
      rows.forEach((row) => Object.assign(row, patch));
      return Response.json(rows);
    }
    if (request.method === "HEAD") {
      const { length } = selectRows(tables[table] ?? [], url.searchParams);
      return new Response(null, {
        headers: { "content-range": `*/${length}` },
      });
    }
    if (request.method === "GET" && url.searchParams.has("tool_input")) {
      return Response.json(matching(tables[table] ?? [], url.searchParams));
    }
    return await http.fetch(request);
  }
  const db: DbClient = createClient<Database>(URL_BASE, "key", {
    global: { fetch: answer },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { db, tables };
}

/** selectRows, with the one jsonb filter the lead agent uses: tool_input @> {…}. */
function matching(rows: Array<Row>, params: URLSearchParams): Array<Row> {
  const contains = params.get("tool_input");
  if (!contains?.startsWith("cs.")) {
    return selectRows(rows, params);
  }
  const rest = new URLSearchParams(params);
  rest.delete("tool_input");
  const wanted: Row = JSON.parse(contains.slice(3));
  return selectRows(
    rows.filter((row) => holds(row.tool_input, wanted)),
    rest,
  );
}

/** jsonb @> for a flat object. */
function holds(value: unknown, wanted: Row): boolean {
  const row = Object(value) as Row;
  return Object.entries(wanted).every(([key, item]) => row[key] === item);
}
