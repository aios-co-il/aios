// Adds the data's own fields (fb_ fields from Facebook included) and the old
// Hebrew Facebook aliases to the template variables.

/** Adds `data`'s primitive fields and the Facebook aliases to `variables`. */
export function registerDataVariables(
  variables: Record<string, string>,
  data: any,
): void {
  const stringifyVariable = (value: unknown): string => {
    if (value === undefined || value === null) {
      return "";
    }
    if (typeof value === "string") {
      return value;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  };

  const registerVariable = (key: string, value: unknown, override = false) => {
    if (!key || value === undefined || value === null) {
      return;
    }
    const textValue = stringifyVariable(value);
    if (override || !(key in variables)) {
      variables[key] = textValue;
    }

    // Register common spacing variants so {{fb_phone_number}}, {{fb phone number}}
    // and {{fb_phone number}} can all resolve to the same value.
    const underscore = key.replace(/\s+/g, "_");
    if (!(underscore in variables)) {
      variables[underscore] = textValue;
    }
    const spaced = key.replace(/_/g, " ");
    if (!(spaced in variables)) {
      variables[spaced] = textValue;
    }
  };

  // Add all primitive dynamic fields from data, including fb_ fields from Facebook.
  for (const [key, value] of Object.entries(data || {})) {
    if (["string", "number", "boolean"].includes(typeof value)) {
      registerVariable(key, value);
    }
  }

  // Backward-compatible aliases for older Facebook templates that used Hebrew labels
  // instead of the real Facebook field keys (for example {{fb_שם_מלא}}).
  const fbFullName =
    data?.fb_full_name ||
    data?.fb_name ||
    data?.["fb_full name"] ||
    data?.contact_name ||
    data?.company_name;
  const fbPhone =
    data?.fb_phone_number ||
    data?.fb_phone ||
    data?.["fb_phone number"] ||
    data?.phone ||
    data?.sender_phone;
  const fbEmail = data?.fb_email || data?.email;
  registerVariable("fb_שם_מלא", fbFullName);
  registerVariable("fb_שם מלא", fbFullName);
  registerVariable("fb_שם", fbFullName);
  registerVariable("fb_מספר_טלפון", fbPhone);
  registerVariable("fb_מספר טלפון", fbPhone);
  registerVariable("fb_טלפון", fbPhone);
  registerVariable("fb_אימייל", fbEmail);
  registerVariable("fb_מייל", fbEmail);
}
