import { executeCreateClient } from "./create-client.ts";
import { executeUpdateClient } from "./update-client.ts";
import { executeUpdateClientStatus } from "./update-client-status.ts";
import type { ClientToolContext } from "../client-contracts.ts";

type ClientRecordRequest =
  | { name: "create_client"; args: Parameters<typeof executeCreateClient>[0] }
  | { name: "update_client"; args: Parameters<typeof executeUpdateClient>[0] }
  | {
      name: "update_client_status";
      args: Parameters<typeof executeUpdateClientStatus>[0];
    };

/** Dispatches client record operations to their executors. */
export async function executeClientRecordTool(
  request: ClientRecordRequest,
  context: ClientToolContext,
) {
  switch (request.name) {
    case "create_client":
      return executeCreateClient(request.args, context);
    case "update_client":
      return executeUpdateClient(request.args, context);
    case "update_client_status":
      return executeUpdateClientStatus(request.args, context);
  }
}
