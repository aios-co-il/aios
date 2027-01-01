/** A request as the messages about it need it. */
export type ClientAccessRequest = {
  clientName: string;
  agencyName: string | null;
  requesterName: string;
  /** The name the requester typed. */
  requestedName: string;
};

/** What an owner reads: who asks, for which client, and where to decide. */
export function ownerMessage(
  requests: Array<ClientAccessRequest>,
  url: string,
): string {
  return [
    "*בקשת שיוך ללקוח קיים*",
    `מבקש השיוך: ${requests[0].requesterName}`,
    ...requests.map(
      ({ clientName, agencyName }) =>
        `לקוח: ${clientName}${agencyName ? ` (${agencyName})` : ""}`,
    ),
    "הלקוח כבר קיים, והבקשה נשלחה במקום לפתוח אותו שוב.",
    `לאישור או לדחייה: ${url}`,
  ].join("\n");
}

/** What the requester reads; a rejection repeats only the name they typed. */
export function decisionMessage(
  request: Pick<ClientAccessRequest, "clientName" | "requestedName">,
  approved: boolean,
): string {
  return approved
    ? `הבקשה אושרה: שויכת ללקוח ${request.clientName}, והוא מופיע עכשיו ברשימת הלקוחות שלך.`
    : `הבקשה לשיוך ללקוח "${request.requestedName}" לא אושרה. לשאלות אפשר לפנות לבעל הארגון.`;
}

/** The page where the organization's requests are decided. */
export function requestsUrl(appUrl: string, tenantSlug: string): string {
  return `${appUrl.replace(/\/+$/, "")}/t/${encodeURIComponent(tenantSlug)}/client-access`;
}
