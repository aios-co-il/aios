/** A copy concept as stored in a work item's payload. */
export type CopyConcept = {
  id: string;
  name: string;
  bigIdea: string;
  visualLanguage: string;
  hook: string;
  copyAngle: string;
  whyItWorks: string;
  reference: string;
  /** Linked stored copy variation id. */
  copyId: string;
  /** Linked וריאציה key (1, 2, …). */
  copyKey: string;
  approved: boolean;
  approvedAt: string | null;
};

/** Field labels Carmen may use for each concept field. */
export const FIELD_ALIASES: Record<
  keyof Omit<
    CopyConcept,
    "id" | "approved" | "approvedAt" | "copyId" | "copyKey"
  >,
  Array<string>
> = {
  name: ["שם", "name", "title"],
  bigIdea: ["רעיון", "רעיון גדול", "big idea", "idea"],
  visualLanguage: ["ויזואל", "שפה ויזואלית", "visual", "visual language"],
  hook: ["הוק", "סצנה", "hook", "scene"],
  copyAngle: ["קופי", "זווית קופי", "copy"],
  whyItWorks: ["למה", "למה זה עובד", "why"],
  reference: ["רפרנס", "reference", "ref"],
};

/** The copy variation number named in a copy angle ("וריאציה 2" or a leading "2"). */
export function extractCopyKey(value: string) {
  const match =
    value.match(/(?:וריאציה|variation)\s*(\d+)/i) || value.match(/^(\d+)\b/);
  return match?.[1] ?? "";
}

/** A blank, unapproved concept with a fresh id. */
export function emptyConcept(): CopyConcept {
  return {
    id: crypto.randomUUID(),
    name: "",
    bigIdea: "",
    visualLanguage: "",
    hook: "",
    copyAngle: "",
    whyItWorks: "",
    reference: "",
    copyId: "",
    copyKey: "",
    approved: false,
    approvedAt: null,
  };
}

/** The value as a plain object, or null. */
export function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** The trimmed string, or "" for anything else. */
export function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
