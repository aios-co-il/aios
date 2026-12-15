import { replaceTemplateVariables } from "../template-variables.ts";

/**
 * The step's message with the run's variables filled in; a link step
 * appends its resolved URL so WhatsApp shows a preview.
 */
export function composeWaMessage(
  config: any,
  vars: Record<string, unknown>,
  tenantSlug: string | undefined,
): string {
  let message = replaceTemplateVariables(
    config.message_template,
    { ...vars },
    tenantSlug,
  );
  if (config.media_type === "link" && config.media_url) {
    const resolvedLink = replaceTemplateVariables(
      config.media_url,
      { ...vars },
      tenantSlug,
    );
    message = `${message}\n\n${resolvedLink}`;
  }
  return message;
}
