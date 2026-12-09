import { toolInputObjectSchema } from "../../tool-input-schemas.ts";
import { z } from "npm:zod@3.25.76";
import { optionalToolTextSchema } from "../../tool-input-schemas.ts";
import { loadKbLiveRow } from "./live-row.ts";
import type { ToolExecutionContext } from "../../tool-context.ts";

/** Preserves the existing kb_open executor and side-effect order. */
export async function executeKbOpen(
  args: KbOpenArgs,
  context: ToolExecutionContext,
) {
  const input = kbOpenInputSchema.parse(args);

  const { supabase, accessibleTenantIds } = context;

  // tenant-scope: pointer lookup retains the requested pointer ID and caller-resolved tenant set (AIO-95).
  const { data: ptr, error: pErr } = await supabase
    .from("carmen_memory_pointers")
    .select("*")
    .eq("id", input.pointer_id)
    .in("tenant_id", accessibleTenantIds)
    .maybeSingle();
  if (pErr) {
    throw pErr;
  }
  if (!ptr) {
    return { error: "pointer not found" };
  }
  // Fetch live row from source
  let live: unknown = null;
  try {
    const tableMap: Record<string, string> = {
      client: "clients",
      campaigner: "campaigners",
      task: "tasks",
      message: "chat_messages",
      lead: "leads",
      report: "seo_reports",
      system: "",
    };
    const table = tableMap[ptr.entity_type as string] ?? ptr.entity_type;
    if (table) {
      live = await loadKbLiveRow(
        supabase,
        table,
        ptr.entity_id,
        accessibleTenantIds,
      );
    }
  } catch (error) {
    console.error("[kb-open] best-effort operation failed", error);
  }
  // Bump access count async
  supabase
    .from("carmen_memory_pointers")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", ptr.id)
    .then(({ error }) => {
      if (error) {
        console.error("[kb-open] access update failed", error);
      }
    });
  return { pointer: ptr, live };
}

type KbOpenArgs = { pointer_id: string };

/** Fields consumed by kbOpen; parse once before executing the tool. */
const kbOpenInputSchema = toolInputObjectSchema.pipe(
  z.object({
    pointer_id: optionalToolTextSchema.pipe(
      z.string({ required_error: "pointer_id is required" }),
    ),
  }),
);
