/** The demo screen under a module's answer. Its names are invented; none is customer data. */
import {
  choice,
  group,
  list,
  numberIn,
  optional,
  text,
  toggle,
  variants,
} from "../build.ts";

const tone = choice("צבע הערך", [
  { value: "up", label: "חיובי" },
  { value: "down", label: "שלילי" },
]);

const row = group("שורה", {
  title: text("כותרת"),
  lead: optional(
    choice("סימן בתחילת השורה", [
      { value: "avatar", label: "דמות" },
      { value: "done", label: "בוצע" },
      { value: "todo", label: "לביצוע" },
      { value: "play", label: "הפעלה" },
      { value: "toggle", label: "מתג" },
    ]),
  ),
  sub: optional(text("שורת משנה")),
  meta: optional(text("פרט", 40)),
  pill: optional(text("תגית", 40)),
  value: optional(text("ערך", 40)),
  tone: optional(tone),
});

const rows = list("שורות", row, { min: 1, max: 6 });

const kpi = group("מדד", {
  label: text("תווית", 40),
  value: text("ערך", 40),
  tone: optional(tone),
});

const bubble = group("הודעה", {
  text: text("טקסט"),
  mine: toggle("הודעה של העסק"),
});

export const systemMock = variants("מסך הדגמה", "kind", {
  rows: group("רשימה", { rows, note: optional(text("הערה")) }),
  chat: group("צ'אט", {
    bubbles: list("הודעות", bubble, { min: 1, max: 8 }),
    note: text("הערה"),
  }),
  stats: group("מדדים", {
    kpis: list("מדדים", kpi, { min: 1, max: 4 }),
    bars: optional(
      list("עמודות גרף", numberIn("גובה", { min: 0, max: 100, step: 1 }), {
        min: 2,
        max: 12,
      }),
    ),
    barsLabel: optional(text("כותרת הגרף", 60)),
    rows: optional(rows),
  }),
  document: group("מסמך", {
    title: text("שם המסמך"),
    signer: text("שם החותם", 60),
    rows,
  }),
});
