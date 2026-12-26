/** The message box hint; a phone has no Enter-to-send tip, and no room for one. */
export function chatInputPlaceholder(hasFile: boolean, isMobile: boolean) {
  if (hasFile) {
    return "הוסף כיתוב (אופציונלי)...";
  }

  return isMobile ? "הודעה..." : "הקלד הודעה... (Enter לשליחה)";
}
