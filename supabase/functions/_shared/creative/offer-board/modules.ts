/** The offer board's bullets: read from the copy, and up to four footer modules with icons. */

export const OFFER_ICON_NAMES = [
  "search",
  "file-search",
  "clipboard-list",
  "shield",
  "sparkles",
  "message-circle",
  "phone",
  "badge-check",
] as const;

export type OfferIconName = (typeof OFFER_ICON_NAMES)[number];

export function parseOfferBullets(copyText: string): Array<string> {
  const fromMarks = copyText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[-*•✓]/.test(line))
    .map((line) => line.replace(/^[-*•✓]+\s*/, "").trim())
    .filter((line) => line.length >= 2 && line.length <= 42);
  if (fromMarks.length > 0) {
    return fromMarks.slice(0, 4);
  }
  return [];
}

export function footerModules(bullets: Array<string> = []) {
  const usable = bullets.filter(
    (item) => item.length >= 2 && item.length <= 16,
  );
  if (usable.length < 2) {
    return [];
  }
  return usable.slice(0, 4).map((label, index) => ({
    icon: iconForLabel(label, index),
    label,
  }));
}

function iconForLabel(label: string, index: number): OfferIconName {
  const value = label.toLowerCase();
  if (/חיפוש|search|\bai\b|גוגל|צ['׳]אט/.test(value)) {
    return "search";
  }
  if (/אתר|audit|בדיק/.test(value)) {
    return "file-search";
  }
  if (/אסטרטג|תכנון|strategy/.test(value)) {
    return "clipboard-list";
  }
  if (/ליווי|support|הגנ/.test(value)) {
    return "shield";
  }
  if (/שיח|וואטסאפ|whatsapp|message/.test(value)) {
    return "message-circle";
  }
  if (/טלפון|שיחה|phone/.test(value)) {
    return "phone";
  }
  return OFFER_ICON_NAMES[index % OFFER_ICON_NAMES.length];
}
