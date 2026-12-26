import type { DbClient } from "../_shared/supabase-clients.ts";
import { runCarmenAI } from "../_shared/carmen.ts";
import type { AskBrain } from "./ask.ts";

/** The production brain: the org's Carmen agent, speaking as the organization's character. */
export function carmenBrain(db: DbClient): AskBrain {
  return (tenantId, question, phone, name) =>
    runCarmenAI(db, null, tenantId, question, [], phone, name, null, null, {
      kind: "organization",
    });
}
