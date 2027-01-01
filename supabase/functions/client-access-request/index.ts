/**
 * client-access-request: a signed-in person asks to be assigned to a client
 * that exists out of their sight, and an admin of the organization decides.
 */
import { notifyRequester } from "../_shared/client-access/notify.ts";
import { requestClientAccess } from "../_shared/client-access/request.ts";
import { requireAuth } from "../_shared/security.ts";
import { serviceClient, userClient } from "../_shared/supabase-clients.ts";
import { handleClientAccess } from "./handler.ts";

Deno.serve((req) =>
  handleClientAccess(req, {
    caller: requireAuth,
    request: (ask) => requestClientAccess(serviceClient(), ask),
    // As the caller, so the database decides whether they may.
    decide: (authorization, { request_id, approve }) =>
      userClient(authorization).rpc("decide_client_access_request", {
        p_request_id: request_id,
        p_approve: approve,
      }),
    notifyRequester: (requestId, approved) =>
      notifyRequester(serviceClient(), requestId, approved),
  }),
);
