import type { ModuleMockData } from "./moduleMockTypes";

/** Demo screens for the modules that handle a lead until it closes. */
export const SALES_MOCKS = {
  leads: {
    kind: "rows",
    rows: [
      { lead: "avatar", title: "דנה לוי", meta: "פייסבוק", pill: "חדש" },
      {
        lead: "avatar",
        title: "יואב כהן",
        meta: "גוגל",
        pill: "נשלחה הודעה",
      },
      {
        lead: "avatar",
        title: "מיכל אברהם",
        meta: "דף נחיתה",
        pill: "פגישה נקבעה",
      },
      { lead: "avatar", title: "רון שגיא", meta: "וואטסאפ", pill: "נסגר" },
    ],
  },
  chat: {
    kind: "chat",
    bubbles: [
      { text: "היי, ראיתי את המודעה. אפשר פרטים?", mine: false },
      { text: "היי דנה! בשמחה. מתי נוח לך לשיחה קצרה?", mine: true },
      { text: "מחר בעשר", mine: false },
      { text: "מעולה, קבעתי ביומן ושלחתי זימון", mine: true },
    ],
    note: "נשלח אוטומטית · משימת המשך נפתחה",
  },
  automations: {
    kind: "rows",
    rows: [
      {
        lead: "toggle",
        title: "ליד חדש מפייסבוק",
        sub: "ליד נוצר ← הודעת וואטסאפ ← משימה",
      },
      {
        lead: "toggle",
        title: "ברוכים הבאים ללקוח",
        sub: "לקוח נוסף ← הודעה ← הסכם לחתימה",
      },
      {
        lead: "toggle",
        title: "תזכורת לפני פגישה",
        sub: "יום לפני ← הודעה ללקוח",
      },
      {
        lead: "toggle",
        title: "ליד שלא נענה",
        sub: "אחרי 24 שעות ← התראה לאיש המכירות",
      },
    ],
  },
  recordings: {
    kind: "rows",
    rows: [
      {
        lead: "play",
        title: "שיחה עם דנה לוי",
        sub: "שיחת מכירה ראשונה",
        meta: "07:42",
        pill: "תומלל",
      },
      {
        lead: "play",
        title: "שיחה עם יואב כהן",
        sub: "בירור צרכים",
        meta: "12:15",
        pill: "תומלל",
      },
      {
        lead: "play",
        title: "שיחה עם קליניקת גל",
        sub: "שיחת סגירה",
        meta: "05:03",
        pill: "תומלל",
      },
    ],
    note: 'תמלול: "...אז מה שחשוב לי זה שיחזרו ללקוחות באותו יום..."',
  },
  signatures: {
    kind: "document",
    title: "הסכם שירות · סטודיו אור",
    signer: "דנה לוי",
    rows: [
      { lead: "done", title: "נשלח ללקוח", meta: "10:02" },
      { lead: "done", title: "נפתח", meta: "10:05" },
      { lead: "done", title: "נחתם", meta: "10:11" },
    ],
  },
} satisfies Record<string, ModuleMockData>;
