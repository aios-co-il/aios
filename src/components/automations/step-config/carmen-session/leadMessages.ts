import type { CarmenSessionSettings } from "./types";

/** A message the sales agent sends by itself, and how its field reads. */
export type LeadMessage = {
  setting: Extract<
    keyof CarmenSessionSettings,
    `carmen_lead_${"first_message" | "meeting_reminder" | `follow_up_${string}`}`
  >;
  label: string;
  placeholder: string;
  hint: string;
};

/** In the order a lead gets them. */
export const LEAD_MESSAGES: Array<LeadMessage> = [
  {
    setting: "carmen_lead_first_message",
    label: "הודעה ראשונה לליד חדש",
    placeholder: "היי {{name}}, תודה שפנית אלינו! במה אפשר לעזור?",
    hint: "נשלחת פעם אחת לכל ליד חדש שנקלט מטופס, מקמפיין או מאוטומציה, מהקו שנבחר כאן. ליד שהוספתם ידנית לא מקבל אותה. {{name}} מוחלף בשם הפרטי. שדה ריק: הסוכן רק עונה ולא פונה ראשון.",
  },
  {
    setting: "carmen_lead_follow_up_hour",
    label: "פולואפ אחרי שעה",
    placeholder: "{{name}}, רק מוודא שההודעה הגיעה",
    hint: "נשלח רק אם הליד לא ענה להודעה הראשונה, בשעות היום ולא בשבת. שדה ריק: לא נשלח.",
  },
  {
    setting: "carmen_lead_follow_up_day",
    label: "פולואפ אחרי יום",
    placeholder: "היי {{name}}, בהמשך לפנייה שלך, מתי נוח לדבר?",
    hint: "נשלח רק אם הליד עדיין לא ענה. שדה ריק: לא נשלח.",
  },
  {
    setting: "carmen_lead_follow_up_three_days",
    label: "פולואפ אחרי 3 ימים (אחרון)",
    placeholder: "היי {{name}}, אם זה עדיין רלוונטי, אפשר לכתוב לי כאן",
    hint: "נשלח רק אם הליד עדיין לא ענה. שדה ריק: לא נשלח.",
  },
  {
    setting: "carmen_lead_meeting_reminder",
    label: "תזכורת יום לפני פגישה",
    placeholder: "היי {{name}}, תזכורת לפגישה {{date}} בשעה {{time}}",
    hint: 'נשלחת לפי הפגישה שבכרטיס הליד; לפגישה ביום ראשון, ביום שישי. {{date}} מוחלף ב"מחר, יום שלישי 23.12" או ב"ביום ראשון 27.12", לכן לא כותבים "מחר" בטקסט. אפשר גם {{time}} ו-{{location}}. שדה ריק: לא נשלחת.',
  },
];
