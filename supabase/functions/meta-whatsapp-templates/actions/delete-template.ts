// delete: removes a template by name (and one language's id, when given).
import { graphRequest } from "../graph-request.ts";
import { reply } from "../respond.ts";
import type { TemplatesCall } from "../request/templates-call.ts";
import { TEMPLATE_NAME } from "../create/template-rules.ts";

/** Deletes the template on Meta. */
export async function deleteTemplate(call: TemplatesCall): Promise<Response> {
  const templateName = String(call.body.template_name ?? "");
  const templateId = String(call.body.template_id ?? "");
  if (!TEMPLATE_NAME.test(templateName)) {
    return reply({ error: "valid_template_name_required" }, 400);
  }
  const url = new URL(call.baseUrl);
  url.searchParams.set("name", templateName);
  if (templateId) {
    url.searchParams.set("hsm_id", templateId);
  }
  const result = await graphRequest(url, call.transport, { method: "DELETE" });
  if (!result.ok) {
    return reply(
      { error: result.error, meta_error: result.metaError },
      result.status,
    );
  }
  return reply({ success: true });
}
