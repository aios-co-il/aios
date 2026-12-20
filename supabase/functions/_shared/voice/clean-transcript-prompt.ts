/** The LLM prompt that fixes a raw Hebrew voice transcript (aiCleanTranscript). */
export function cleanTranscriptPrompt(
  raw: string,
  knownNames?: Array<string>,
): string {
  const names = (knownNames || [])
    .map((n) => String(n || "").trim())
    .filter(Boolean)
    .slice(0, 400);
  const namesBlock = names.length
    ? `\n\nרשימת שמות אמיתיים במערכת (לקוחות וחברי צוות). אם בתמלול מופיע שם שנשמע דומה לאחד מהם אך משובש — תקן אותו לשם המדויק מהרשימה. אל תמציא שם שלא ברשימה:\n${names.join(", ")}`
    : "";
  const prompt = `אתה מתקן תמלולים של הודעות קוליות בעברית. קיבלת תמלול גולמי שעלול להכיל שגיאות תמלול, הומופונים ומילים משובשות (למשל "קרמן" במקום "כרמן", "דיבור" במקום "דיוור", שמות משובשים). שכתב אותו לטקסט הכי הגיוני, ברור ותקני — תוך שמירה מוחלטת על המשמעות והכוונה המקורית. אל תוסיף מידע, אל תענה על התוכן, אל תקצר ואל תרחיב — רק תקן שגיאות תמלול. אם הטקסט כבר תקין, החזר אותו כמו שהוא. החזר אך ורק את הטקסט המתוקן, בלי הקדמות ובלי מרכאות.${namesBlock}

תמלול גולמי:
${raw}`;
  return prompt;
}
