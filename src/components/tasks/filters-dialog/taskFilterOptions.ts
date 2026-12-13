/** The choices of the advanced task filters. */

export type FilterOption = { value: string; label: string };

export const TASK_TYPE_OPTIONS: Array<FilterOption> = [
  { value: "all", label: "כל הסוגים" },
  { value: "campaign", label: "קמפיין" },
  { value: "creative", label: "קריאייטיב" },
  { value: "collection", label: "קולקשן" },
  { value: "other", label: "אחר / SEO" },
];

export const ASSOCIATION_OPTIONS: Array<FilterOption> = [
  { value: "all", label: "הכל" },
  { value: "clients", label: "לקוחות בלבד" },
  { value: "leads", label: "לידים בלבד" },
  { value: "general", label: "משימות כלליות (ללא שיוך)" },
  { value: "unassigned", label: "לא משוייכות ללקוח" },
];
