// The built-in template variables: contact and task fields from the data,
// today's date and time, and links into the tenant's app.

/** The built-in variables for `data`, with links under `tenantSlug`. */
export function baseVariables(
  data: any,
  tenantSlug?: string,
): Record<string, string> {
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

  return {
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
}
