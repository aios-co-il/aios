import { alertNoWorkingAi } from "../../_shared/ai-outage/alert.ts";
import { chainChat } from "../../_shared/ai-chain/chat-chain.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { CheckRow } from "../check-row.ts";
import { SYSTEM_AI_TENANT_ID } from "../../_shared/openai/resolve-key.ts";

const CREDIT_CHECKS = ["openai_quota", "google_quota", "anthropic_quota"];
const LINK_TIMEOUT_MS = 10_000;

/**
 * Alerts when none of AIOS's AI providers answers. One that is down while another works is only
 * a row on the health screen. The checks run once, so a real question to the internal chain
 * (which also tries OpenRouter) has to fail too before David is told.
 */
export async function alertWhenAllProvidersDown(
  db: Pick<DbClient, "from" | "rpc">,
  rows: Array<CheckRow>,
  ask: () => Promise<unknown> = () =>
    chainChat("ok", { linkTimeoutMs: LINK_TIMEOUT_MS }),
): Promise<void> {
  const anyWorks = rows.some(
    (row) => CREDIT_CHECKS.includes(row.service) && row.status === "ok",
  );
  if (anyWorks || (await ask())) {
    return;
  }
  await alertNoWorkingAi(db, SYSTEM_AI_TENANT_ID);
}
