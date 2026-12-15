// Replaces {{key}} template variables in automation messages. The parts live
// in template-variables/ by topic.
import { baseVariables } from "./template-variables/base.ts";
import { registerDataVariables } from "./template-variables/register.ts";
import { fillTemplate } from "./template-variables/resolve.ts";

// Helper function to replace template variables
export function replaceTemplateVariables(
  template: string,
  data: any,
  tenantSlug?: string,
): string {
  const variables = baseVariables(data, tenantSlug);
  registerDataVariables(variables, data);
  return fillTemplate(template, variables);
}
