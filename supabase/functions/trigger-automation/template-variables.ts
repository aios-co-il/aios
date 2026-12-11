// Helper function to replace template variables
export function replaceTemplateVariables(
  template: string,
  data: any,
  tenantSlug?: string,
): string {
  // Current date/time info
  const now = new Date();
  const days = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  const dayOfWeek = days[now.getDay()];
  const formattedDate = `${now.getDate().toString().padStart(2, "0")}.${(now.getMonth() + 1).toString().padStart(2, "0")}.${now.getFullYear()}`;
  const formattedTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;

  // Format due_date if provided
  let formattedDueDate = "";
  if (data.due_date) {
    const dueDate = new Date(data.due_date);
    formattedDueDate = `${dueDate.getDate().toString().padStart(2, "0")}.${(dueDate.getMonth() + 1).toString().padStart(2, "0")}.${dueDate.getFullYear()}`;
  }

  // Priority translation
  const priorityMap: Record<string, string> = {
    high: "גבוהה",
    medium: "בינונית",
    low: "נמוכה",
  };
  const priorityValue = data.priority?.toString() || "";
  const formattedPriority =
    priorityMap[priorityValue.toLowerCase()] || priorityValue;

  // Base URL for links - use actual production URL
  const appUrl = Deno.env.get("APP_URL") || "https://aios.co.il";
  const baseUrl = tenantSlug ? `${appUrl}/t/${tenantSlug}` : appUrl;

  const variables: Record<string, string> = {
    // Contact info
    contact_name: data.contact_name || "",
    company_name: data.company_name || data.name || "",
    phone: data.phone || "",
    email: data.email || "",
    status: data.status || data.new_status || "",
    old_status: data.old_status || "",
    new_status: data.new_status || data.status || "",
    // Date/time
    date: formattedDate,
    time: formattedTime,
    day_of_week: dayOfWeek,
    // Task info
    task_title: data.task_title || "",
    task_status: data.task_status || "",
    client_name: data.client_name || "",
    campaigner_name: data.campaigner_name || "",
    agency_name: data.agency_name || "",
    priority: formattedPriority,
    due_date: formattedDueDate,
    // Link variables
    tasks_link: `${baseUrl}/tasks`,
    leads_link: `${baseUrl}/leads`,
    clients_link: `${baseUrl}/clients`,
    // Chat/message variables
    message_text: data.message_text || "",
    sender_name: data.contact_name || data.sender_name || "",
    sender_phone: data.sender_phone || "",
    group_name: data.group_name || "",
    group_invite_link: data.group_invite_link || "",
  };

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

  const normalizeTemplateKey = (key: string) =>
    key
      .trim()
      .toLowerCase()
      .replace(/[\s_\-־״"'`.,:;!?؟،()[\]{}<>/\\|]+/g, "");
  const normalizedVariables = new Map<string, string>();
  for (const [key, value] of Object.entries(variables)) {
    normalizedVariables.set(normalizeTemplateKey(key), value);
  }

  return template.replace(
    /\{\{([^}]+)\}\}/g,
    (match: string, rawKey: string) => {
      const key = rawKey.trim();
      if (variables[key] !== undefined) {
        return variables[key];
      }
      const normalizedValue = normalizedVariables.get(
        normalizeTemplateKey(key),
      );
      if (normalizedValue !== undefined) {
        return normalizedValue;
      }
      return match;
    },
  );
}
