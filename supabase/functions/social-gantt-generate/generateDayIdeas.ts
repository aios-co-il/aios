export const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

export const AI_GATEWAY_URL = "https://api.openai.com/v1/chat/completions";

/** Generate the existing social calendar ideas for one date. */
export async function generateDayIdeas(params: {
  date: string;
  tenant_id: string;
}) {
  const { date } = params;

  // Parse the date to understand context (day of week, month, upcoming events)
  const d = new Date(date);
  const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  const monthNames = [
    "ינואר",
    "פברואר",
    "מרץ",
    "אפריל",
    "מאי",
    "יוני",
    "יולי",
    "אוגוסט",
    "ספטמבר",
    "אוקטובר",
    "נובמבר",
    "דצמבר",
  ];
  const dayOfWeek = dayNames[d.getDay()];
  const monthName = monthNames[d.getMonth()];
  const dayNum = d.getDate();
  const year = d.getFullYear();

  const systemPrompt = `אתה מנהל תוכן סושיאל מדיה מנוסה בישראל.
תפקידך להציע רעיונות לפוסטים לפי תאריך ספציפי, תוך התחשבות ב:
- אקטואליה ישראלית ועולמית (חגים, אירועים, מגמות)
- ימים מיוחדים בלוח השנה הישראלי והבינלאומי
- טרנדים עונתיים ותרבותיים
- ימי המודעות הבינלאומיים
- אירועי ספורט, תרבות, כלכלה

כל רעיון צריך להיות ספציפי, אקטואלי ורלוונטי לתאריך.
כתוב בעברית.`;

  const userPrompt = `תאריך: יום ${dayOfWeek}, ${dayNum} ב${monthName} ${year}

צור 4 רעיונות לפוסטים סושיאל שמתאימים לתאריך הזה.
חשוב על: מה קורה בישראל ובעולם בתקופה הזו? אילו חגים/אירועים/ימי מודעות קרובים?
מה הטרנדים הרלוונטיים לחודש הזה?

החזר JSON בפורמט הבא (בלי markdown, רק JSON טהור):
{
  "ideas": [
    {
      "topic": "נושא קצר ומדויק",
      "rationale": "למה הרעיון הזה רלוונטי לתאריך הזה (1-2 משפטים)",
      "platform": "instagram",
      "hook": "פתיח קצר לפוסט (משפט אחד מושך)"
    }
  ]
}`;

  const response = await fetch(AI_GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.85,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI Gateway error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";

  let parsed;
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { ideas: [] };
  } catch {
    parsed = { ideas: [] };
  }

  return { ideas: parsed.ideas || [] };
}
