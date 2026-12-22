/** How a task's 0-10 priority reads on its card: a label and a tint. */

/** High from 8, medium from 4, else low. */
export function priorityBadge(priority: number) {
  if (priority >= 8) {
    return "גבוהה";
  }
  if (priority >= 4) {
    return "בינונית";
  }
  return "נמוכה";
}

/** The card's background, border and text colours for the same bands. */
export function priorityTone(priority: number) {
  if (priority >= 8) {
    return "bg-surface-status-red border-destructive text-destructive";
  }
  if (priority >= 4) {
    return "bg-status-progress-surface border-brand-highlight/60 text-status-foreground";
  }
  return "bg-status-draft-surface border-border text-status-foreground";
}
