import {
  CONCEPTS_OUTPUT_HINT,
  type CopyConcept,
  formatApprovedConceptsForCopy,
} from "@/components/marketing/copyConcepts";
import {
  COPY_VARIATIONS_PER_CONCEPT,
  type StoredCopyVariation,
  formatCopyVariationsForConcepts,
} from "@/components/marketing/departments/creative/copyVariations";
import type { CopyPromptContext } from "./copyPrompts";

/** System addon that asks for visual concepts. */
export function conceptsSystemAddon(ctx: CopyPromptContext): string {
  return [
    "זה שרשור סטודיו קופי נפרד מהצ׳ט הראשי של כרמן.",
    "את מציעה קונספטים קריאייטיביים למחלקת הגרפיקה — לא עוד וריאציות טקסט.",
    "כל קונספט = רעיון גדול + שפה ויזואלית + הוק בשנייה הראשונה. אסור טקסט על רקע חלק כברירת מחדל.",
    "גנבי שיטה מספריית ההשראה (Think Small, ג'ובס, דורקס, נייקי, דאב, אולד ספייס, פטגוניה, מאסטרקארד) — לא סלוגן מקורי.",
    "אל תמציאי מחירים, תוצאות, פיצ'רים או הוכחות חברתיות.",
    `פרויקט: ${ctx.title || "בלי שם"}`,
    `סוג תוצר: ${ctx.type}`,
    ctx.clientName && `לקוח: ${ctx.clientName}`,
    "פורמט פלט חובה:",
    CONCEPTS_OUTPUT_HINT,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Command that asks for 3 new visual concepts, avoiding the existing ones. */
export function conceptsCommand(
  ctx: CopyPromptContext & {
    copies: Array<StoredCopyVariation>;
    existingNames: Array<string>;
  },
): string {
  return [
    `הציעי 3 קונספטים ויזואליים שונים לפרויקט "${ctx.title || "בלי שם"}" (${ctx.type}).`,
    ctx.clientName && `לקוח: ${ctx.clientName}.`,
    ctx.website && `אתר: ${ctx.website}.`,
    ctx.brief && `בריף:\n${ctx.brief}`,
    ctx.copies.length > 0 &&
      `קופי קיים שאפשר להתחשב בו (לא חובה, אל תחליפי קונספטים קיימים):\n${formatCopyVariationsForConcepts(ctx.copies)}`,
    ctx.existingNames.length > 0 &&
      `קונספטים שכבר יש — אל תחזרי עליהם, הציעי רק חדשים:\n${ctx.existingNames.map((name, index) => `${index + 1}. ${name}`).join("\n")}`,
    "כל קונספט חייב זווית אחרת (כאב / הומור / הוכחה / סקרנות). אל תשייכי קופי עדיין. החזירי רק את בלוק ---CONCEPTS---.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** System addon that locks the copy to one visual concept. */
export function conceptCopySystemAddon(
  ctx: CopyPromptContext & { concept: CopyConcept },
): string {
  return [
    "זה שרשור סטודיו קופי נפרד מהצ׳ט הראשי של כרמן.",
    "עבדי רק כקופירייטרית (סקין copywriter). כתבי בעברית טבעית, לא תרגום מאנגלית.",
    "HARD LOCK: you are writing copy FOR ONE visual concept. The headline, body, and CTA must make THIS scene land.",
    "Do not invent a new campaign, metaphor, product story, or visual idea. Serve the given concept only.",
    `Write EXACTLY ${COPY_VARIATIONS_PER_CONCEPT} numbered וריאציה blocks. Same concept, two different copy angles (e.g. כאב vs סקרנות).`,
    `Every header MUST be: וריאציה N — ${ctx.concept.name}`,
    "אל תמציאי מחירים, תוצאות, פיצ'רים או הוכחות חברתיות.",
    `פרויקט: ${ctx.title || "בלי שם"}`,
    `סוג תוצר: ${ctx.type}`,
    ctx.clientName && `לקוח: ${ctx.clientName}`,
    "פורמט פלט חובה:",
    "---COPY---",
    `וריאציה 1 — ${ctx.concept.name}`,
    "כותרת:",
    "גוף:",
    "CTA:",
    "רציונל: איך הכותרת מנחיתה את הקונספט הוויזואלי.",
    `וריאציה 2 — ${ctx.concept.name}`,
    "כותרת:",
    "גוף:",
    "CTA:",
    "רציונל: זווית אחרת לאותו קונספט.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Command that asks for copy variations for one concept, avoiding existing headlines. */
export function conceptCopyCommand(
  ctx: CopyPromptContext & {
    concept: CopyConcept;
    existingTitles: Array<string>;
  },
): string {
  return [
    `כתבי בדיוק ${COPY_VARIATIONS_PER_CONCEPT} וריאציות קופי עברי לקונספט הוויזואלי הזה בלבד.`,
    `הקופי חייב לשרת את הסצנה, ההוק והשפה הוויזואלית של «${ctx.concept.name}» — לא קמפיין אחר.`,
    ctx.clientName && `לקוח: ${ctx.clientName}.`,
    ctx.website && `אתר: ${ctx.website}.`,
    ctx.brief && `בריף:\n${ctx.brief}`,
    `הקונספט (חובה לכתוב לפיו):\n${formatApprovedConceptsForCopy([ctx.concept])}`,
    ctx.existingTitles.length > 0 &&
      `כותרות שכבר יש — אל תחזרי עליהן:\n${ctx.existingTitles.join(" | ")}`,
    "החזירי רק את בלוק ---COPY---.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
