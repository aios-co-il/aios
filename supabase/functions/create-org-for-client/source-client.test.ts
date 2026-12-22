// Production returned 404 "Client not found" for every client: the select
// named clients.contact_email, which does not exist, so the read failed.
// The compile-time check below fails `deno test` when a column is not on
// the generated clients row.
import { assertEquals } from "jsr:@std/assert";
import type { Database } from "../../../src/integrations/supabase/types.ts";
import { SOURCE_CLIENT_COLUMNS } from "./source-client.ts";

type ClientColumn = keyof Database["public"]["Tables"]["clients"]["Row"];

Deno.test(
  "every column the source client read selects is a clients column",
  () => {
    const columns: ReadonlyArray<ClientColumn> = SOURCE_CLIENT_COLUMNS;
    assertEquals(new Set(columns).size, SOURCE_CLIENT_COLUMNS.length);
  },
);
