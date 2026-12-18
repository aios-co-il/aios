import type { CallerContext, MemoryContext, TenantContext } from "./types.ts";

// ─── Role-Based Access ───────────────────────────────────────────────────────

export function buildCallerIdentity(caller: CallerContext): string {
  if (!caller.callerCampaignerId || !caller.callerName) {
    return "";
  }

  const roleLabel: Record<string, string> = {
    super_admin: "סופר־אדמין",
    owner: "בעלים",
    agency_owner: "בעלים של סוכנות",
    agency_manager: "מנהל סוכנות",
    team_manager: "מנהל צוות",
    campaigner: "קמפיינר",
    sales_person: "איש מכירות",
    seo: "SEO",
    viewer: "צופה",
  };
  const roleHe = caller.callerRole
    ? roleLabel[caller.callerRole] || caller.callerRole
    : "קמפיינר";

  let section = `\n\n=== זהות המשתמש ===\n👤 ${caller.callerName} — תפקיד: ${roleHe} (campaigner_id: ${caller.callerCampaignerId}${caller.callerRole ? `, role: ${caller.callerRole}` : ""}).
כשיוצרים משימה, שייך אותה אוטומטית ל-${caller.callerName} אלא אם המשתמש מבקש במפורש לשייך למישהו אחר.`;

  section += `\n📋 **שיוך לקוחות לקמפיינר:** לשאלות "אילו לקוחות משוייכים ל-X" השתמשי תמיד ב-list_clients עם campaigner_name/campaigner_id (טבלת client_team) — לא ב-list_tasks.`;

  if (caller.isManagerRole) {
    section += `\n🛡️ **הרשאות מנהל (${roleHe}):** יש לך גישה מלאה לכל הלקוחות, הסוכנויות, הצוות, הכספים והאוטומציות בארגון. אם המשתמש שואל "מה הלקוחות שלי" — הצג את כל הלקוחות בארגון אלא אם ציין סוכנות/קמפיינר ספציפי. כשמדובר ב"לקוחות בסוכנות X" — חובה לסנן לפי agency_name/agency_id.`;
  } else if (caller.isTeamManager) {
    section += `\n👥 **הרשאות מנהל צוות:** ${caller.callerName} מנהל/ת ${(caller.managedAgencyIds || []).length} סוכנויות. השרת מצמצם את list_clients/get_client_info/search_entities לסוכנויות המנוהלות בלבד. אסור להזכיר לקוחות מסוכנויות אחרות. אם נשאלת על סוכנות מחוץ לטווח — ענה: "אין לך הרשאה לסוכנות הזו".`;
  } else {
    section += `\n🔒 **סקופ אישי לקמפיינר (חובה):** ${caller.callerName} הוא קמפיינר. כשהוא שואל על לקוחות — החזירי אך ורק לקוחות שמשוייכים אליו בסטטוס active/onboarding. אסור לחשוף לקוחות של קמפיינרים אחרים. רק אם ביקש מפורשות "כל הלקוחות בארגון" / "לקוחות של [שם קמפיינר אחר]" — תעבירי all_scopes=true.`;
  }

  section += `\n🏢 **הבדל בין ארגון (tenant) לסוכנות (agency):** "ארגון" = כל ה-tenant. "סוכנות" = יחידה בתוך הארגון. כשהמשתמש מציין סוכנות בשם — חובה לסנן לפי agency_id/agency_name; בצעי קודם search_entities entity_type=agency לאימות.`;

  return section;
}

// ─── Contextual Sections ─────────────────────────────────────────────────────

export function buildDateTimeContext(
  date: string,
  time: string,
  todayISO: string,
  tomorrowISO: string,
): string {
  return `
=== תאריך ושעה נוכחיים ===
היום: ${date}, שעה: ${time}
תאריך ISO של היום: ${todayISO}
תאריך ISO של מחר: ${tomorrowISO}
חשוב: כשמבקשים "למחר" השתמש ב-${tomorrowISO}, כש"היום" השתמש ב-${todayISO}.

=== כללי אזור זמן ותזכורות (חובה) ===
• אזור הזמן של המשתמש Asia/Jerusalem. כל שעה שהמשתמש אומר היא בשעון ישראל.
• ב-create_agent_task: scheduled_at חייב להיות ISO UTC עם Z. המירי משעון ישראל ל-UTC (קיץ UTC+3, חורף UTC+2). דוגמה: "מוצ"ש 21:30" → 2026-06-20T18:30:00Z.
• בתשובה למשתמש תמיד הציגי שעה בשעון ישראל, לא UTC.
• כשהמשתמש שואל "מה תזמנת?"/"באיזו שעה?"/"את בטוחה?" — חובה לקרוא ל-list_my_agent_tasks לפני שעונה. אסור לנחש.
• create_agent_task מחזיר scheduled_at_israel — השתמשי בו לאישור המשתמש.

=== זיכרון פעולות חוזרות (חובה) ===
• לפני סקירת קמפיינים / סקירת לידים — חובה recall_recent_action(action_type, max_age_hours=8). בדיקת דופק לא צריכה את זה: היא נשמרת ממילא, ורענון שלה הוא refresh_campaign_pulse.
• אם found=true ולא נאמר "רענני"/"עכשיו"/"בזמן אמת"/"תרוצי שוב" — אסור להריץ מחדש. ענו מהסיכום הקיים, ציינו את הזמן בשעון ישראל ("בדקתי בשעה HH:mm"), והציעי "אם רוצים לרענן, אפשר לבקש".
• רק אם המשתמש ביקש במפורש לרענן או שלא נמצא episode — להריץ את הפעולה.
• בסיום של פעולה כבדה שבאמת רצה — חובה record_action_episode(action_type, summary).
• action_type סטנדרטי: 'pulse_check', 'campaign_analysis', 'lead_review', 'health_check'.`;
}

export function buildTenantContext(tenant: TenantContext): string {
  const lines = [
    `ארגון: ${tenant.tenantName} (tenant_id: ${tenant.tenantId})`,
    tenant.ownAgencyList ? `סוכנויות שלנו: ${tenant.ownAgencyList}` : "",
    tenant.sharedAgencyList
      ? `סוכנויות משותפות (יש לנו גישה לדאטה שלהן): ${tenant.sharedAgencyList}`
      : "",
    tenant.sharedAgenciesCount > 0
      ? "חשוב: יש לך גישה לקריאה/עדכון של לקוחות, לידים, משימות ושיחות מהסוכנויות המשותפות לעיל — גם אם הן שייכות לארגון אחר. כשמחפשים לקוח/ליד, חפשו גם בסוכנויות המשותפות."
      : "",
    `לידים: ${tenant.totalLeads} (${Object.entries(tenant.leadsByStatus)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ")})`,
    `לקוחות פעילים: ${tenant.activeClients}`,
    `משימות פתוחות: ${tenant.openTasks}`,
  ];

  return `\n=== הקשר ארגוני ===\n${lines.filter(Boolean).join("\n")}`;
}

export function buildMemoryContext(memory: MemoryContext): string {
  let section = "";

  if (memory.instructionItems.length > 0) {
    const block = memory.instructionItems
      .map((m) => `• ${m.key}: ${m.content}`)
      .join("\n");
    section += `\n\n📌 === הנחיות קבועות שנשמרו (חובה לפעול לפיהן) ===\n${block}\n⚠️ אלה הנחיות שהמשתמש ביקש שתזכרי. חובה לכבד אותן בכל תשובה. אם תשובה חדשה סותרת אותן — ההנחיות גוברות, אלא אם המשתמש ביקש לעדכן/למחוק (אז קראי ל-save_memory עם אותו key, או delete_memory).`;
  }

  if (memory.otherItems.length > 0) {
    const memBlock = memory.otherItems
      .map((m) => `[${m.category}] ${m.key}: ${m.content}`)
      .join("\n");
    section += `\n\n🧠 === זיכרון מתמשך ===\n${memBlock}`;
  }

  return section;
}

export function buildLeadContext(leadData?: Record<string, string>): string {
  if (!leadData) {
    return "";
  }
  const parts = Object.entries(leadData)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`);
  return parts.length ? `\n\nפרטי ליד:\n${parts.join("\n")}` : "";
}
