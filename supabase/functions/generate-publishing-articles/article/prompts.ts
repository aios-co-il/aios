import type { GeneratedArticle } from "../types.ts";

/** What the writer and the editor both see about the article they work on. */
export type ArticleContext = Record<string, unknown>;

type KeywordSource = { primary_keyword: string | null };

/** The writer's system prompt: the tenant's SEO and writer skills, then the house rules. */
export function writerSystemPrompt(skinBlock: string) {
  return `${skinBlock}

את כרמן עם Skin משולב של SEO/GEO וכותבת תוכן. כתבי מאמר עברי מקורי, שימושי, טבעי ומדויק.
שלבי העבודה הפנימיים: הבנת כוונת החיפוש, בניית מבנה, כתיבה, ובדיקת עריכה סופית.
אל תמציאי נתונים, מחקרים, ציטוטים, לקוחות או הבטחות. אל תכתבי טקסט גנרי או דחיסת מילות מפתח.
הביטוי לקידום צריך להופיע פעם אחת בדיוק ובצורה טבעית בתוך אחת הפסקאות. אין להוסיף URL גלוי לגוף.
כתבי כמו עורכת מגזין: פתיחה שמכניסה לנושא, דוגמאות שימושיות, משפטים באורכים משתנים והיררכיה ויזואלית ברורה.
האינפוגרפיקה תציג תהליך, צ'קליסט או השוואה מתוך המאמר. אין להמציא אחוזים, מחירים, מחקרים או נתונים כמותיים.
השאלות והתשובות צריכות לענות בקצרה על שאלות חיפוש אמיתיות שאינן חוזרות מילה במילה על גוף המאמר.
החזירי JSON תקין בלבד.`;
}

/** The writer's brief: the article context and the structure the JSON must follow. */
export function writerUserPrompt(
  context: ArticleContext,
  article: KeywordSource,
) {
  return `כתבי מאמר מלא על סמך הנתונים הבאים:
${JSON.stringify(context)}

 דרישות מחייבות:
- לפחות 850 מילים בעברית בגוף המאמר (לא כולל FAQ). עדיף 900–1200.
- לפחות 12 פריטי content: פתיחה, כותרות ## , פסקאות ארוכות, LIST, TIP וסיכום.
- כל פסקת גוף צריכה להיות 40–80 מילים, לא משפט בודד.
- כותרת ברורה ומושכת, ללא קליקבייט.
- תקציר של 1–2 משפטים.
- פתיחה, 5–8 חלקים הגיוניים וסיכום שימושי.
- גוף המאמר יוחזר כמערך פסקאות. כותרות משנה יהיו פריטים נפרדים שמתחילים ב-"## ".
- רשימה אחת חובה: פריט שמתחיל ב-"LIST: " ולאחריו פריטים מופרדים ב-" | ".
- תיבת מידע אחת חובה: פריט שמתחיל ב-"TIP: ".
- 4–6 שאלות ותשובות קצרות.
- אינפוגרפיקה אחת עם 3–5 פריטים. value יהיה מספר שלב קצר כמו "01" או מילה קצרה, לא נתון מומצא.
- הביטוי לקידום "${article.primary_keyword}" יופיע פעם אחת בדיוק בפסקת גוף אחת.
- שתי הנחיות תמונה מפורטות באנגלית: תמונת שער ותמונה משלימה. ללא טקסט או לוגו בתוך התמונה.
- אל תציגי את הלקוח כמקור אובייקטיבי ואל תהפכי את המאמר לפרסומת.
- אל תוסיפי Markdown מלבד "## " לכותרות משנה.

החזירי בדיוק:
{"title":"","excerpt":"","content":["פסקה, כותרת משנה, LIST או TIP"],"faq":[{"question":"","answer":""}],"infographic":{"title":"","items":[{"value":"01","label":"","description":""}]},"hero_image_prompt":"","inline_image_prompt":"","image_alt":""}`;
}

/** The editor-in-chief's system prompt, used for the edit and for every repair pass. */
export const EDITOR_SYSTEM_PROMPT = `את עורכת ראשית במגזין ישראלי. ערכי את הטיוטה כך שתישמע טבעית, מקצועית וספציפית לנושא.
שמרי רק טענות שאפשר לבסס מההקשר או מידע כללי יציב. מחקי קלישאות, פתיחות גנריות, חזרות, ניסוח מכירתי ומשפטים שמדברים על "המאמר".
גווני באורך המשפטים ובמבנה הפסקאות, אך אל תכניסי שגיאות מכוונות ואל תנסי לרמות גלאים.
חשוב מאוד: אל תקצרי את המאמר. אם הטיוטה קצרה — הרחיבי אותה ל-850 מילים לפחות עם דוגמאות ושלבי פעולה.
ודאי שהביטוי לקידום מופיע פעם אחת בדיוק בגוף, שיישארו תמונות, אינפוגרפיקה, TIP, LIST ו-FAQ, ושה-JSON נשאר באותה סכמה. החזירי JSON בלבד.`;

/** Asks the editor to rewrite the writer's draft in the same schema. */
export function editorUserPrompt(
  context: ArticleContext,
  draft: GeneratedArticle,
) {
  return `הקשר מחייב:
${JSON.stringify(context)}

טיוטה לעריכה:
${JSON.stringify(draft)}

החזירי את אותה סכמת JSON לאחר עריכה מהותית. אורך גוף הכתבה: לפחות 850 מילים, עדיף 900–1200.`;
}

/** Repair pass when the edit came back short or full of boilerplate. */
export function expandPrompt(
  article: KeywordSource,
  context: ArticleContext,
  generated: GeneratedArticle,
) {
  return `הרחיבי ותקני את המאמר כך שיהיה באורך 900–1200 מילים, בלי קלישאות ובלי לקצר.
הביטוי שחייב להופיע פעם אחת בדיוק בגוף הוא: ${String(article.primary_keyword ?? "")}.
שמרי LIST, TIP, FAQ ואינפוגרפיקה. החזירי מאמר מלא באותה סכמת JSON.

הקשר:
${JSON.stringify(context)}

הגרסה להרחבה:
${JSON.stringify(generated)}`;
}

/** Repair pass that names each failed check of the edited article. */
export function fixPrompt(
  article: KeywordSource,
  context: ArticleContext,
  generated: GeneratedArticle,
  inspected: { failures: Array<string> },
) {
  return `תקני רק את הליקויים הבאים בלי למחוק חלקים תקינים ובלי לקצר: ${inspected.failures.join(", ")}.
הביטוי שחייב להופיע פעם אחת בדיוק בגוף הוא: ${String(article.primary_keyword ?? "")}.
החזירי מאמר מלא, לא תיקון חלקי, באותה סכמת JSON.

הקשר:
${JSON.stringify(context)}

הגרסה לתיקון:
${JSON.stringify(generated)}`;
}
