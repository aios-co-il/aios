import { z } from "npm:zod@3.25.76";
import type { RunBody } from "../run/contracts.ts";

/** `direct_tool` (carmen-tools-mcp); each field is narrowed where it is used. */
export const directToolSchema = z.object({
  action: z.string().optional().catch(undefined),
  caller: z.unknown(),
  approval_id: z.string().optional().catch(undefined),
  approved_by: z.unknown(),
  name: z.unknown(),
  args: z.record(z.unknown()).catch({}),
});

/** Direct callers may omit fields; the HTTP boundary supplies defaults before dispatch. */
export type DirectToolRequest = Partial<z.infer<typeof directToolSchema>>;

export interface DirectToolBody extends Pick<RunBody, "tenant_id" | "user_id"> {
  direct_tool?: DirectToolRequest | null;
}
