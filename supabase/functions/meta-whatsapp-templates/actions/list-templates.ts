// list: every template of the WABA, following Graph's pages (at most 20).
import { graphRequest } from "../graph-request.ts";
import { reply } from "../respond.ts";
import type { TemplatesCall } from "../request/templates-call.ts";

const FIELDS =
  "id,name,status,category,language,parameter_format,components,rejected_reason,quality_score";
const MAX_PAGES = 20;

type TemplatePage = {
  data?: Array<unknown>;
  paging?: { cursors?: { after?: string }; next?: string };
};

/** The templates, whether more pages were left, and whether the caller manages them. */
export async function listTemplates(call: TemplatesCall): Promise<Response> {
  const templates: Array<unknown> = [];
  let after = "";
  let pageCount = 0;
  do {
    const url = new URL(call.baseUrl);
    url.searchParams.set("fields", FIELDS);
    url.searchParams.set("limit", "100");
    if (after) {
      url.searchParams.set("after", after);
    }
    const result = await graphRequest<TemplatePage>(url, call.transport);
    if (!result.ok) {
      return reply(
        { error: result.error, meta_error: result.metaError },
        result.status,
      );
    }
    templates.push(...(result.data.data ?? []));
    after = String(result.data.paging?.cursors?.after ?? "");
    pageCount++;
    if (!result.data.paging?.next) {
      after = "";
    }
  } while (after && pageCount < MAX_PAGES);
  return reply({
    templates,
    truncated: Boolean(after),
    can_manage: call.canManage,
  });
}
