// Carmen's answer to a client's campaign question in its group: its report
// links, written the same way every time, so nothing internal can reach the
// client.

/** The answer that carries the client's report links. */
export function clientReportReply(links: Array<string>): string {
  return [
    "היי 🙂 הנה הדוח העדכני של הקמפיינים שלכם:",
    ...links,
    "",
    "לשאלה על מה שרואים בדוח, או לבקשת שינוי, הקמפיינר שלכם יחזור אליכם.",
  ].join("\n");
}
