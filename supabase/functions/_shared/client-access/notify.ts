import { appOrigin } from "../carmen/skin-gallery.ts";
import { sendStaffAlert } from "../staff-alert/send.ts";
import type { DbClient } from "../supabase-clients.ts";
import { loadClientAccessRequests } from "./load.ts";
import { decisionMessage, ownerMessage, requestsUrl } from "./messages.ts";
import { ownerPhones } from "./owner-phones.ts";

type Alert = { tenantId: string; phone: string; message: string };

/**
 * WhatsApps the organization's owners about new requests. The requests are
 * already saved and shown in the app, so a failure is logged and never thrown.
 */
export async function notifyOwners(
  db: DbClient,
  requestIds: Array<string>,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    const requests = await loadClientAccessRequests(db, requestIds);
    if (!requests.length) {
      return;
    }
    const { tenantId, tenantSlug } = requests[0];
    const message = ownerMessage(
      requests,
      requestsUrl(appOrigin(null, Deno.env.get("APP_URL")), tenantSlug),
    );
    for (const phone of await ownerPhones(db, tenantId)) {
      await alert(db, { tenantId, phone, message }, fetchImpl);
    }
  } catch (error) {
    console.error("[client-access] owners not notified", { requestIds, error });
  }
}

/** WhatsApps the requester the decision; a failure is logged and never thrown. */
export async function notifyRequester(
  db: DbClient,
  requestId: string,
  approved: boolean,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    const [request] = await loadClientAccessRequests(db, [requestId]);
    if (!request?.requesterPhone) {
      console.warn("[client-access] requester has no phone", { requestId });
      return;
    }
    await alert(
      db,
      {
        tenantId: request.tenantId,
        phone: request.requesterPhone,
        message: decisionMessage(request, approved),
      },
      fetchImpl,
    );
  } catch (error) {
    console.error("[client-access] requester not notified", {
      requestId,
      error,
    });
  }
}

/** Sends one staff alert from Carmen's line and logs one that did not leave. */
async function alert(
  supabase: DbClient,
  { tenantId, phone, message }: Alert,
  fetchImpl: typeof fetch,
): Promise<void> {
  const result = await sendStaffAlert({
    supabase,
    supabaseUrl: Deno.env.get("SUPABASE_URL") ?? "",
    serviceRoleKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    tenantId,
    phone,
    message,
    fetchImpl,
  });
  if (!result.sent) {
    console.error("[client-access] alert not sent", {
      tenantId,
      status: result.status,
      error: result.error,
    });
  }
}
