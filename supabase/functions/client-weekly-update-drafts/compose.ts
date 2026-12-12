/**
 * The weekly update a client gets in its WhatsApp group, written from the
 * client's latest pulse snapshot only: numbers the pulse already shows, no AI
 * and no internal notes. A person approves the text before it goes out.
 */

/** The 7-day numbers of a client's latest pulse snapshot. */
export type WeeklyFacts = {
  clientName: string;
  /** Last day the numbers cover (YYYY-MM-DD), or null when unknown. */
  freshThrough: string | null;
  spend: number;
  leads: number;
  cpl: number | null;
  /** CPL change vs the week before, in percent; positive means dearer. */
  cplChangePct: number | null;
  isEcommerce: boolean;
  purchases: number;
  revenue: number;
  roas: number | null;
};

/** True when the week has something to report. */
export function hasActivity(facts: WeeklyFacts): boolean {
  return facts.spend > 0 || facts.leads > 0 || facts.purchases > 0;
}

/** The Hebrew message; every line starts with a Hebrew word. */
export function composeWeeklyUpdate(facts: WeeklyFacts): string {
  const lines = [
    `שלום ${facts.clientName}, הנה העדכון השבועי על הקמפיינים${period(facts.freshThrough)}:`,
    `הוצאה על פרסום: ${shekels(facts.spend)}`,
  ];
  if (facts.leads > 0 || !facts.isEcommerce) {
    lines.push(`לידים: ${facts.leads}`);
  }
  if (facts.cpl !== null && facts.leads > 0) {
    lines.push(
      `עלות לליד: ${shekels(facts.cpl)}${cplTrend(facts.cplChangePct)}`,
    );
  }
  if (facts.isEcommerce) {
    lines.push(`רכישות: ${facts.purchases}, הכנסות: ${shekels(facts.revenue)}`);
    if (facts.roas !== null) {
      lines.push(`החזר על הפרסום (ROAS): ${facts.roas.toFixed(1)}`);
    }
  }
  lines.push("נמשיך לעקוב ולשפר. יש שאלות? אנחנו כאן.");
  return lines.join("\n");
}

function period(freshThrough: string | null): string {
  const end = freshThrough
    ? new Date(`${freshThrough.slice(0, 10)}T00:00:00Z`)
    : null;
  if (!end || Number.isNaN(end.getTime())) {
    return " ל-7 הימים האחרונים";
  }
  const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
  return ` לימים ${dayMonth(start)} עד ${dayMonth(end)}`;
}

function dayMonth(date: Date): string {
  return `${date.getUTCDate()}.${date.getUTCMonth() + 1}`;
}

function shekels(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ₪`;
}

function cplTrend(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct) || Math.abs(pct) < 5) {
    return "";
  }
  const word = pct < 0 ? "ירידה" : "עלייה";
  return ` (${word} של ${Math.round(Math.abs(pct))}% לעומת השבוע הקודם)`;
}
