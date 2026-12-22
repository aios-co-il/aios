/** What a new agent starts with. */
export type AgentTemplate = {
  key: string;
  label: string;
  hint: string;
  name: string;
  talent: string;
  settings: {
    system_prompt?: string;
    writing_style?: string;
    allowed_tools?: Array<string>;
  };
  /** Starter items of the agent's Knowledge tab, for the org to fill in. */
  knowledge: Array<{ title: string; content: string }>;
};

/** Until the org fills an item in, the agent reads this and does not guess. */
const TO_FILL =
  "עוד לא מולא. עד שימולא, אל תענה על זה מהראש: אמור שנציג יחזור עם תשובה.";

const SALES_PROMPT = `אתה הסוכן הראשון שליד פוגש. המטרה: להבין מה הליד צריך, לענות על מה שכתוב בידע, ולהעביר לצוות ליד חם עם כל הפרטים.

איך מנהלים שיחה:
1. פתח בחום ובקצרה, ושאל שאלה אחת בכל הודעה.
2. ברר לפי הסדר: מה הצורך, מה דחוף, מה כבר ניסו, ומי מחליט.
3. ענה על שאלות לפי הידע. כשיש התנגדות, הכר בה, תן עובדה אחת מהידע ושאל מה חשוב לליד.
4. כשהליד מתאים, הצע שיחה עם נציג ושאל מתי נוח לו. הצוות מאשר את המועד.
5. כשהליד לא מתאים או לא מעוניין, הודה לו וסיים יפה.

מה לא עושים: לא לוחצים, לא ממציאים מחיר או הנחה, לא מבטיחים תוצאה.`;

/** The ready sales agent: answers the org's leads and hands warm ones to the team. */
export const SALES_AGENT_TEMPLATE: AgentTemplate = {
  key: "sales",
  label: "סוכן מכירות",
  hint: 'עונה ללידים של הארגון, מברר צורך ומעביר לצוות. אחרי היצירה: ממלאים את לשונית הידע, ובוחרים אותו באוטומציה עם ההגבלה "רק הלידים של הארגון".',
  name: "סוכן מכירות",
  talent: "מענה ללידים, בירור צורך ותיאום שיחה עם נציג",
  settings: {
    system_prompt: SALES_PROMPT,
    writing_style: "חם, ענייני וקצר. עד שלושה משפטים בהודעה.",
    allowed_tools: ["add_lead_update", "update_lead_status"],
  },
  knowledge: [
    "מי אנחנו ומה אנחנו מוכרים",
    "מחירים ותנאים",
    "למי זה מתאים ולמי לא",
    "שאלות נפוצות ותשובות",
    "התנגדויות ומה עונים",
    "שעות פעילות ודרכי קשר",
  ].map((title) => ({ title, content: TO_FILL })),
};

export const AGENT_TEMPLATES: Array<AgentTemplate> = [
  {
    key: "blank",
    label: "סוכן ריק",
    hint: "מתחילים מאפס.",
    name: "",
    talent: "",
    settings: {},
    knowledge: [],
  },
  SALES_AGENT_TEMPLATE,
];
