import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

type Json = Record<string, unknown>;

/** Minimal Supabase stub for executeAgentTool tests. */
export function stubAgentToolSupabase(options: {
  connections?: Array<Record<string, unknown>>;
  onInvoke?: (name: string, body: Json) => Json;
  fetchImpl: typeof fetch;
}): SupabaseClient {
  const connections = options.connections ?? [];
  return {
    functions: {
      invoke: async (name: string, opts: { body: Json }) => ({
        data: options.onInvoke?.(name, opts.body) ?? { ok: true },
        error: null,
      }),
    },
    from: (table: string) => {
      if (table !== "agent_mcp_connections") {
        throw new Error(`unexpected table ${table}`);
      }
      return {
        select: () => ({
          eq: (column: string, value: unknown) => ({
            eq: (column2: string, value2: unknown) => ({
              single: async () => {
                const row = connections.find(
                  (c) => c[column] === value && c[column2] === value2,
                );
                return {
                  data: row ?? null,
                  error: row ? null : { message: "0" },
                };
              },
            }),
          }),
        }),
      };
    },
  } as unknown as SupabaseClient;
}
