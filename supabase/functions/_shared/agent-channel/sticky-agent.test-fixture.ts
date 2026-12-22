import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../database.types.ts";

/** Exercise the actual SDK while replacing only its HTTP transport. */
export function openChatClient(
  calls: Array<string>,
  data: (table: string) => { row: unknown; rows: unknown },
  error?: { message: string },
) {
  return createClient<Database>(
    "https://sticky-test.supabase.co",
    "test-service-key",
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const request = new Request(input, init);
          const table = new URL(request.url).pathname.split("/").at(-1) || "";
          calls.push(table);

          if (error) {
            return Promise.resolve(Response.json(error, { status: 400 }));
          }

          const result = data(table);
          const rows =
            table === "cursor_sticky_agents"
              ? result.row
                ? [result.row]
                : []
              : result.rows;

          return Promise.resolve(Response.json(rows));
        },
      },
    },
  );
}
