const BULLET = /^\s*•\s*/;
/** WhatsApp bold is one star on each side; Markdown would read it as italics. */
const SINGLE_STAR_BOLD = /(?<![*\w])\*(?![\s*])([^*\n]*[^*\s])\*(?![*\w])/g;

/**
 * Summaries can carry WhatsApp formatting: "• " lines and *bold*. Markdown joins such lines
 * into one paragraph, so they become a real list and real bold before rendering.
 */
export function whatsAppTextToMarkdown(text: string): string {
  const lines: Array<string> = [];
  let inList = false;

  for (const line of text.split("\n")) {
    const isBullet = BULLET.test(line);
    if (inList && !isBullet && line.trim()) {
      // Without the blank line Markdown glues this text to the last bullet.
      lines.push("");
    }
    lines.push(line.replace(BULLET, "- ").replace(SINGLE_STAR_BOLD, "**$1**"));
    inList = isBullet;
  }

  return lines.join("\n");
}
