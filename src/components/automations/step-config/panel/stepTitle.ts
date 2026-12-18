const TITLES: Record<string, string> = {
  trigger: "הגדרת טריגר",
  action: "הגדרת פעולה",
  condition: "הגדרת תנאי (IF)",
  switch: "הגדרת מיתוג (Switch)",
  merge: "הגדרת מיזוג (Merge)",
  loop: "הגדרת לולאה (Loop)",
  code: "הגדרת קוד (Code)",
  error_branch: "הגדרת טיפול בשגיאה",
  agent: "הגדרת סוכן AI",
};

/** Sheet title for a step type; any other type is a delay. */
export function stepTitle(stepType: string): string {
  return Object.prototype.hasOwnProperty.call(TITLES, stepType)
    ? TITLES[stepType]
    : "הגדרת השהייה";
}
