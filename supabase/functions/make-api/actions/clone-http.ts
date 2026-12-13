// The HTTP module edits only clone_scenario makes: the table in an older
// template's data body, and the webhook secret header.
import type { RequestFields } from "../request.ts";

/** Writes the table, campaign type and tenant into a JSON data body, or the table into a text one. */
export function setTableInData(
  mapper: any,
  fields: RequestFields,
  table_id: string,
) {
  if (!mapper.data) {
    return;
  }
  try {
    const dataObj =
      typeof mapper.data === "string" ? JSON.parse(mapper.data) : mapper.data;
    dataObj.table_id = table_id;
    dataObj.campaign_type =
      fields.campaign_type || dataObj.campaign_type || "leads";
    if (fields.tenant_id) {
      dataObj.tenant_id = fields.tenant_id;
    }
    mapper.data = JSON.stringify(dataObj);
  } catch {
    if (typeof mapper.data === "string") {
      mapper.data = mapper.data.replace(
        /"table_id"\s*:\s*"[^"]*"/,
        `"table_id": "${table_id}"`,
      );
    }
  }
}

/** Sets the x-webhook-secret header, when there is a secret and a header list. */
export function setWebhookSecret(mapper: any, secret: string | undefined) {
  if (!secret || !mapper.headers) {
    return;
  }
  const existingSecretHeader = mapper.headers.findIndex(
    (h: any) => h.name === "x-webhook-secret",
  );
  if (existingSecretHeader >= 0) {
    mapper.headers[existingSecretHeader].value = secret;
  } else {
    mapper.headers.push({ name: "x-webhook-secret", value: secret });
  }
}
