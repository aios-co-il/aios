// Connects the chosen numbers of each account: subscribes AIOS's app to the
// account's webhooks, readies each number and saves it as a line.
import {
  isCoexistenceFinishEvent,
  type MetaWhatsAppSessionInfo,
} from "../../_shared/meta-whatsapp.ts";
import { graphJson } from "../graph/graph-api.ts";
import { listPhoneNumbers, type MetaPhone } from "../graph/phone-numbers.ts";
import { reply } from "../respond.ts";
import { textField, type AuthCall } from "../request/auth-call.ts";
import { readyPhone, type PhoneSetup } from "./connect-phone.ts";
import { saveLine } from "./save-line.ts";

export type ConnectRequest = {
  token: string;
  pin: string;
  wabaIds: Array<string>;
  sessionInfo: MetaWhatsAppSessionInfo;
};

/** Connects every chosen number; the connections and warnings. */
export async function connectNumbers(
  call: AuthCall,
  req: ConnectRequest,
): Promise<Response> {
  const { token, sessionInfo } = req;
  const graphVersion = call.app.graphVersion;
  const requestedCoexistence =
    call.action === "complete" &&
    isCoexistenceFinishEvent(textField(call.body, "session_event"));
  const requestedPhoneIds = chosenPhoneIds(call, sessionInfo);
  const connected: Array<Record<string, unknown>> = [];
  const setup: PhoneSetup = { token, graphVersion, pin: req.pin, warnings: [] };

  for (const wabaId of req.wabaIds) {
    await graphJson(
      `${wabaId}/subscribed_apps`,
      token,
      { method: "POST" },
      graphVersion,
    );
    const allPhones = await listPhoneNumbers(wabaId, token, graphVersion);
    const phones = requestedPhoneIds.size
      ? allPhones.filter((phone) => requestedPhoneIds.has(String(phone.id)))
      : allPhones;
    // A multi-WABA batch may select numbers from only some accounts. Accounts
    // without a selected phone are not errors; continue to the selected ones.
    if (!phones.length && requestedPhoneIds.size) {
      continue;
    }
    if (!phones.length) {
      throw new Error("No WhatsApp business phone number was returned by Meta");
    }

    for (const phone of phones) {
      if (requestedCoexistence && phone.is_on_biz_app !== true) {
        throw new Error(
          "Meta did not confirm WhatsApp Business App coexistence for this number",
        );
      }
      const ready = await readyPhone(phone, setup);
      if (ready instanceof Response) {
        return ready;
      }
      const settings = {
        waba_id: wabaId,
        business_id: sessionInfo.business_id ?? null,
        phone_number_id: String(phone.id),
        display_phone_number: phone.display_phone_number ?? null,
        verified_name: phone.verified_name ?? null,
        quality_rating: phone.quality_rating ?? null,
        platform_type: phone.platform_type ?? "CLOUD_API",
        coexistence_enabled: ready.coexistence,
        already_registered: !ready.coexistence && ready.alreadyOnCloud,
        onboarding_method:
          call.action === "connect_manual" ? "manual_token" : "embedded_signup",
        webhook_subscribed_at: new Date().toISOString(),
        contacts_sync_request_id: ready.contactsSyncRequestId,
        history_sync_request_id: ready.historySyncRequestId,
        graph_version: graphVersion,
      };
      const lineId = await saveLine(
        call.admin,
        { tenantId: call.tenantId, userId: call.user.id, token },
        phone,
        settings,
      );
      connected.push(connection(lineId, phone, ready.coexistence));
    }
  }

  if (!connected.length) {
    throw new Error(
      "None of the selected WhatsApp phone numbers was returned by Meta",
    );
  }
  return reply({
    success: true,
    connections: connected,
    warnings: setup.warnings,
  });
}

/** The numbers the operator picked, plus the one Embedded Signup reported. */
function chosenPhoneIds(
  call: AuthCall,
  sessionInfo: MetaWhatsAppSessionInfo,
): Set<string> {
  const { body } = call;
  return new Set(
    [
      ...(Array.isArray(body.phone_number_ids)
        ? body.phone_number_ids.filter(
            (value): value is string => typeof value === "string",
          )
        : []),
      ...(typeof body.phone_number_id === "string"
        ? [body.phone_number_id]
        : []),
      ...(call.action === "complete" && sessionInfo.phone_number_id
        ? [sessionInfo.phone_number_id]
        : []),
    ].filter(Boolean),
  );
}

/** The connection as the browser shows it. */
function connection(lineId: string, phone: MetaPhone, coexistence: boolean) {
  return {
    integration_id: lineId,
    phone_number_id: phone.id,
    display_phone_number: phone.display_phone_number,
    verified_name: phone.verified_name,
    coexistence,
  };
}
