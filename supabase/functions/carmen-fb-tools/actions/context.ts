import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FbRequest } from "../contracts.ts";
import type { AdToolCaller } from "../../_shared/ad-tools/caller.ts";

/** What every action reads: the request body, the service client, the caller's tenant and FB token. */
export type FbActionCtx = {
  body: FbRequest;
  supabase: DbClient;
  tenant_id: string;
  token: string;
  caller: AdToolCaller;
  action: string;
};

/** A Response ends the request as is (errors); an object is the action's result. */
export type FbActionResult = Response | Record<string, unknown>;

export type FbAction = (ctx: FbActionCtx) => Promise<FbActionResult>;
