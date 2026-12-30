/** Checks the caller, watches every scope and sends what is waiting. */
import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { corsHeaders, json } from "../_shared/http/cors-json.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { deliverPending } from "./deliver.ts";
import { loadScopes } from "./scopes.ts";
import { checkScope, type ScopeCheck } from "./check-scope.ts";

export type WatchDeps = {
  db: () => Pick<DbClient, "from" | "rpc">;
  env: (name: string) => string | undefined;
  fetchImpl?: typeof fetch;
  now?: () => Date;
};

/** The function's request handler; only the service role (the cron) may run it. */
export function createAdAccountWatchHandler(deps: WatchDeps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }
    const authorization = req.headers.get("Authorization");
    if (
      !isGatewayServiceRoleRequest(
        authorization,
        projectServiceRoleKeys(deps.env),
      )
    ) {
      return json({ error: "unauthorized" }, 401);
    }
    try {
      const result = await runWatch(deps);
      return json(result, result.failed_scopes ? 500 : 200);
    } catch (error) {
      console.error("[ad-account-watch] run failed", messageOf(error));
      return json({ error: "internal error" }, 500);
    }
  };
}

/** One run. A scope that fails is logged and counted; the others still run. */
async function runWatch(deps: WatchDeps) {
  const db = deps.db();
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now?.() ?? new Date();
  const checks: Array<ScopeCheck> = [];
  let failed = 0;
  for (const scope of await loadScopes(db)) {
    try {
      checks.push(await checkScope({ db, fetchImpl, scope, now }));
    } catch (error) {
      failed++;
      console.error(
        "[ad-account-watch] scope failed",
        scope.id,
        messageOf(error),
      );
    }
  }
  const messages = await deliverPending({
    db,
    fetchImpl,
    env: deps.env,
    checks,
    now,
  });
  const result = {
    accounts: checks.reduce((sum, check) => sum + check.accounts, 0),
    unread: checks.reduce((sum, check) => sum + check.unread, 0),
    failed_scopes: failed,
    messages,
  };
  console.log("[ad-account-watch] done", JSON.stringify(result));
  return result;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
