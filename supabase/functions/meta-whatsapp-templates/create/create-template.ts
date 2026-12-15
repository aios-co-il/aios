// create: checks a new template against Meta's rules and submits it for
// approval: optional header, body with examples, footer, quick replies.
import { graphRequest } from "../graph-request.ts";
import { reply } from "../respond.ts";
import type { TemplatesCall } from "../request/templates-call.ts";
import { bodyComponents } from "./body-component.ts";
import { explainTemplateMetaError } from "./explain-meta-error.ts";
import { headerComponent } from "./header-component.ts";
import { quickRepliesComponent } from "./quick-replies.ts";
import {
  placeholderIndexes,
  TEMPLATE_NAME,
  type Invalid,
} from "./template-rules.ts";

type TemplateInput = Record<string, unknown>;

/** Validates the posted template and creates it on Meta. */
export async function createTemplate(call: TemplatesCall): Promise<Response> {
  const payload = templatePayload(templateInput(call.body.template));
  if ("invalid" in payload) {
    return reply({ error: payload.invalid }, 400);
  }
  const result = await graphRequest(new URL(call.baseUrl), call.transport, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!result.ok) {
    const explained = explainTemplateMetaError(
      result.metaError,
      result.error,
      call.settings,
    );
    return reply({ ...explained, meta_error: result.metaError }, result.status);
  }
  return reply({ success: true, template: result.data });
}

/** The posted template object ({} when missing). */
function templateInput(value: unknown): TemplateInput {
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...value }
    : {};
}

/** The Graph create body, or the first rule the template breaks. */
function templatePayload(
  template: TemplateInput,
): Record<string, unknown> | Invalid {
  const name = String(template.name ?? "");
  const category = String(template.category ?? "UTILITY").toUpperCase();
  const language = String(template.language ?? "he");
  const examples: Array<string> = Array.isArray(template.examples)
    ? template.examples.map((value: unknown) => String(value).trim())
    : [];
  const headerFormat = String(template.header_format ?? "NONE").toUpperCase();
  const headerText = String(template.header_text ?? "").trim();

  if (!TEMPLATE_NAME.test(name)) {
    return { invalid: "template_name_must_be_lowercase_snake_case" };
  }
  if (!["UTILITY", "MARKETING"].includes(category)) {
    return { invalid: "unsupported_template_category" };
  }
  if (!/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)) {
    return { invalid: "invalid_language_code" };
  }
  const body = bodyComponents(
    String(template.body_text ?? "").trim(),
    String(template.footer_text ?? "").trim(),
    examples,
  );
  if ("invalid" in body) {
    return body;
  }
  const header = headerComponent({
    format: headerFormat,
    text: headerText,
    example: String(template.header_example ?? "").trim(),
    handle: String(template.header_handle ?? "").trim(),
  });
  if (header && "invalid" in header) {
    return header;
  }
  const buttons = quickRepliesComponent(template.quick_replies);
  if (buttons && "invalid" in buttons) {
    return buttons;
  }

  const components = [header, body.body, body.footer, buttons].filter(
    (component) => component !== null,
  );
  const createPayload: Record<string, unknown> = {
    name,
    category,
    language,
    components,
  };
  if (
    body.variableCount > 0 ||
    (headerFormat === "TEXT" && placeholderIndexes(headerText).length > 0)
  ) {
    createPayload.parameter_format = "positional";
  }
  return createPayload;
}
