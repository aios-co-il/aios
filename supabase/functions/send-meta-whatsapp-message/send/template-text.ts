// send-meta-whatsapp-message: the text of a sent template, for chat history.
import { renderTemplateText } from "../../_shared/meta-whatsapp.ts";
import type { CloudApiTransport } from "../../_shared/kapso/cloud-api.ts";
import type { Template } from "../request/send-request.ts";

type Component = { type?: unknown; parameters?: unknown };

/**
 * The template's body with its parameters filled in, or null when no
 * template was sent or Meta does not list it. Called after the send, so a
 * failure here never affects delivery.
 */
export async function sentTemplateText(
  template: Template | null | undefined,
  wabaId: unknown,
  transport: CloudApiTransport,
): Promise<string | null> {
  if (!template?.name) {
    return null;
  }
  const components: Array<Component> = Array.isArray(template.components)
    ? template.components
    : [];
  const body = components.find((component) => component?.type === "body");
  const parameters = (
    Array.isArray(body?.parameters) ? body.parameters : []
  ).map((parameter: Record<string, unknown>) => String(parameter?.text ?? ""));
  return await renderTemplateText(
    String(wabaId ?? ""),
    String(template.name),
    String(template.language ?? "he"),
    parameters,
    transport,
  );
}
