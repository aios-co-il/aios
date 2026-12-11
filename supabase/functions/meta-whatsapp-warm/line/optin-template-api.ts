// The WABA's message templates on the Graph API: find the opt-in template by
// name, or submit it for Meta's approval.
import {
  DEFAULT_LEAD_OPTIN_BODY,
  DEFAULT_LEAD_OPTIN_BUTTON_TEXT,
} from "../../_shared/meta-whatsapp.ts";

export type TemplateApi = {
  graphVersion: string;
  wabaId: string;
  accessToken: string;
};

type MetaTemplate = { name?: string; status?: string };

/** The WABA's template endpoint. */
function templatesUrl(api: TemplateApi): string {
  return `https://graph.facebook.com/${api.graphVersion}/${api.wabaId}/message_templates`;
}

/** The template with exactly this name, if the WABA has one. */
export async function findTemplate(
  api: TemplateApi,
  templateName: string,
): Promise<MetaTemplate | undefined> {
  const listUrl = new URL(templatesUrl(api));
  listUrl.searchParams.set("name", templateName);
  listUrl.searchParams.set(
    "fields",
    "id,name,status,language,category,components",
  );
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${api.accessToken}` },
  });
  const listJson = await listRes.json().catch(() => ({}));
  const templates: Array<MetaTemplate> = listJson?.data ?? [];
  return templates.find((t) => t.name === templateName);
}

/** Submits the Hebrew opt-in template (body + one quick reply) as UTILITY. */
export async function submitTemplate(
  api: TemplateApi,
  templateName: string,
): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  const createRes = await fetch(templatesUrl(api), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${api.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: templateName,
      category: "UTILITY",
      language: "he",
      parameter_format: "positional",
      components: [
        { type: "BODY", text: DEFAULT_LEAD_OPTIN_BODY },
        {
          type: "BUTTONS",
          buttons: [
            { type: "QUICK_REPLY", text: DEFAULT_LEAD_OPTIN_BUTTON_TEXT },
          ],
        },
      ],
    }),
  });
  const json = await createRes.json().catch(() => ({}));
  return { ok: createRes.ok && !json?.error, json };
}
