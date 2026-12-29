// Hebrew word lists that tell a message to a person ("היי דוד") from a message
// about them ("דוד כאן לכל דבר").

/** Words that greet the name beside them. */
export const GREETINGS = new Set([
  "היי",
  "הי",
  "הלו",
  "אהלן",
  "שלום",
  "טוב",
  "טובה",
  "טובים",
  "נעים",
  "תודה",
  "יקר",
  "יקרה",
]);

/** Words that, right after a name, speak to the person. */
export const SPEAKS_TO = new Set([
  ...GREETINGS,
  "אתה",
  "את",
  "אתם",
  "בבקשה",
  "בוקר",
  "צהריים",
  "ערב",
  "ברוך",
  "ברוכה",
  "ברוכים",
  "ברוכות",
  "מה",
  "איך",
  "מתי",
  "איפה",
  "למה",
  "האם",
  "אפשר",
  "יש",
]);

/** Words that, right after a name, ask the person when the clause is a question. */
export const ASKS_IF_CAN = new Set(["יכול", "יכולה", "יכולים", "יכולות"]);

/** Words that, after a comma, still belong to the question before it. */
export const POLITE_ENDINGS = new Set(["בבקשה", "תודה"]);

/** Words that, right after a name, tell others about the person. */
export const SPEAKS_ABOUT = new Set([
  "הוא",
  "היא",
  "כאן",
  "פה",
  "נמצא",
  "נמצאת",
  "זמין",
  "זמינה",
  "אחראי",
  "אחראית",
  "אמר",
  "אמרה",
  "ביקש",
  "ביקשה",
  "כתב",
  "כתבה",
  "רשם",
  "שלח",
  "שלחה",
  "התנתק",
  "יהיה",
  "יחזור",
  "יחזיר",
  "ידבר",
  "יתקשר",
  "יגיע",
  "יענה",
  "יבוא",
  "יטפל",
  "יעדכן",
  "יבדוק",
  "ישלח",
]);

/** Words that, right before a name, make it part of the sentence. */
export const NAMES_THIRD_PERSON = new Set([
  "עם",
  "של",
  "את",
  "על",
  "מול",
  "אצל",
  "לפי",
  "כמו",
  "בלי",
  "דרך",
  "זה",
  "אני",
  "הוא",
  "או",
  "גם",
  "רק",
  "בשם",
  "ליד",
  "הליד",
  "הלקוח",
  "אמר",
  "ביקש",
  "כתב",
  "רשם",
  "שלח",
]);

/** Greetings that start with ש, unlike "שרשם דוד" (that David wrote). */
export const SHIN_GREETINGS = new Set(["שלומך", "שלומכם", "שבת"]);

/** "הליד הזה דוד": a lead's name one word after the lead. */
export const LEAD_WORDS = new Set(["ליד", "הליד", "לליד", "לקוח", "הלקוח"]);
export const LEAD_QUALIFIERS = new Set(["הזה", "חדש", "החדש", "הנוסף"]);

/** "דוד יש לו עדכון" is about him, "דוד יש קמפיין?" is not. */
export const ABOUT_HIM = new Set(["לו", "לה", "להם"]);
