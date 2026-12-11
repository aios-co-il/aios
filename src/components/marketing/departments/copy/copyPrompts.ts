import {
  type CopyConcept,
  formatApprovedConceptsForCopy,
} from "@/components/marketing/copyConcepts";
import { asText, typeLabel } from "./copyText";
import type { CopyItem } from "./types";

/** What every copy studio prompt knows about the project. */
export interface CopyPromptContext {
  title: string | null;
  type: string;
  clientName?: string;
  agencyName?: string;
  website: string;
  brief: string;
}

/** Prompt context of a copy project and its client and agency names. */
export function copyPromptContext(
  item: CopyItem,
  names: { clientName?: string; agencyName?: string },
): CopyPromptContext {
  return {
    title: item.title,
    type: typeLabel(asText(item.payload?.content_type) || "posts"),
    clientName: names.clientName,
    agencyName: names.agencyName,
    website: asText(item.payload?.client_website),
    brief: asText(item.payload?.brief_text),
  };
}

/** System addon for a free chat request in the copy studio. */
export function chatSystemAddon(
  ctx: CopyPromptContext & {
    recordingTitle: string;
    approvedConcepts: Array<CopyConcept>;
  },
): string {
  // Isolation lives in the system addon — never put pulse/health trigger
  // phrases in command_text or resolveActiveSkills will load those skins.
  return [
    "זה שרשור סטודיו קופי נפרד מהצ׳ט הראשי של כרמן.",
    "עבדי רק כקופירייטרית (סקין copywriter) על הפרויקט הזה. כתבי בעברית טבעית, לא תרגום מאנגלית. אל תמציאי מחירים, תוצאות, פיצ'רים או הוכחות חברתיות.",
    "משימות רקע אחרות של כרמן רצות במקביל בשיחות ובקרונים נפרדים — אל תערבבי אותן לכאן ואל תריצי אותן בשרשור הזה.",
    "בהירות לפני חכמות. תועלת לפני פיצ'ר. כל וריאציה = זווית שונה (לא אותו משפט בניסוח אחר).",
    "אם מתאים לבריף, גנבי שיטה מספריית ההשראה של הסקין (פולקסווגן Think Small, ג'ובס, דורקס, נייקי, דאב, אולד ספייס, פטגוניה, מאסטרקארד) — לא סלוגן מקורי — וצייני רפרנס ברציונל.",
    `פרויקט: ${ctx.title || "בלי שם"}`,
    `סוג תוצר: ${ctx.type}`,
    ctx.clientName && `לקוח: ${ctx.clientName}`,
    ctx.agencyName && `סוכנות: ${ctx.agencyName}`,
    ctx.website && `אתר הלקוח: ${ctx.website}`,
    ctx.brief && `בריף:\n${ctx.brief}`,
    ctx.recordingTitle && `הקלטה משויכת: ${ctx.recordingTitle}`,
    ctx.approvedConcepts.length > 0 &&
      "כתבי קופי שמשרת את הקונספטים המאושרים — כל וריאציה לקונספט, לא קמפיין חדש.",
    "פורמט פלט חובה:",
    "---COPY---",
    "וריאציה N — [framework: AIDA/PAS/BAB/4Ps] — [זווית]",
    "כותרת:",
    "גוף:",
    "CTA:",
    "רציונל: משפט אחד מה בודקים מול שאר הווריאציות. רפרנס: [שם קמפיין או בלי] — [עיקרון].",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Command for a free chat request: the project, approved concepts, current copy and the user's ask. */
export function chatCommand(
  ctx: CopyPromptContext & {
    approvedConcepts: Array<CopyConcept>;
    existing: string;
    prompt: string;
  },
): string {
  return [
    `כתבי קופי לפרויקט "${ctx.title || "בלי שם"}" (${ctx.type}).`,
    ctx.clientName && `לקוח: ${ctx.clientName}.`,
    ctx.website && `אתר: ${ctx.website}.`,
    ctx.brief && `בריף:\n${ctx.brief}`,
    ctx.approvedConcepts.length > 0 &&
      `קונספטים מאושרים לכתוב אליהם:\n${formatApprovedConceptsForCopy(ctx.approvedConcepts)}`,
    ctx.existing &&
      `קופי נוכחי בעורך — שפרי לפי הבקשה והחזירי מסמך מלא:\n${ctx.existing}`,
    `בקשת המשתמש:\n${ctx.prompt}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
