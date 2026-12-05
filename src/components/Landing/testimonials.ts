export interface Testimonial {
  /** File stem under `/landing/`: `testimonial-<slug>.mp4` and `.jpg`. */
  slug: string;
  name: string;
  quote: string;
}

/** Clients of Marketing Captain, the team that runs marketing in AIOS. */
export const TESTIMONIALS: Array<Testimonial> = [
  {
    slug: "felix",
    name: "פליקס וויידרמן",
    quote: "דוד הוא מקצוען, מדויק, והכי חשוב, הוא מביא תוצאות.",
  },
  {
    slug: "yael",
    name: "יעל חלמיש",
    quote: "לעבוד עם דוד זה פשוט תענוג. העבודה איתו קלה ומביאה תוצאות.",
  },
  {
    slug: "emanuel",
    name: "עמנואל · רקנטי",
    quote:
      "דוד מנהל לי את הקמפיינים, את מועדון הלקוחות, את כל המעטפת. קפצנו פי שלוש במכירות.",
  },
  {
    slug: "gadi",
    name: "גדי · סנובה ומרינה דייוורס",
    quote:
      "כל פעם שאנחנו רוצים שינוי, השינוי נעשה מיידי. הלקוחות מגיעים, וזה שווה את הכול.",
  },
];

export const CLIENT_NAMES = ["מן מכונות ניקוי", "מיטבים", "Cryptobit", "Imaga"];
