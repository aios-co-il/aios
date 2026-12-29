// send-meta-whatsapp-message: the Cloud API payload for a text or a template.
import { showsLinkPreview } from "../../_shared/whatsapp/link-preview.ts";
import type { Template } from "../request/send-request.ts";

/** The /messages body: the template when one is named, else the text. */
export function graphBody(
  to: string,
  message: unknown,
  template: Template | null | undefined,
): Record<string, unknown> {
  const recipient = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
  };
  if (!template?.name) {
    return {
      ...recipient,
      type: "text",
      text: { preview_url: showsLinkPreview(message), body: String(message) },
    };
  }
  return {
    ...recipient,
    type: "template",
    template: {
      name: template.name,
      language: { code: template.language ?? "he" },
      ...(Array.isArray(template.components)
        ? { components: template.components }
        : {}),
    },
  };
}
