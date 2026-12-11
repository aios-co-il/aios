/** Up to six body lines of a variation, without its header and empty labels. */
export function previewLines(text: string) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const withoutHeader = /^(?:וריאציה|variation)\s*\d+/i.test(lines[0] ?? "")
    ? lines.slice(1)
    : lines;
  return withoutHeader
    .filter((line) => !/^(כותרת|CTA|רציונל|גוף|הצעה)\s*:?\s*$/i.test(line))
    .slice(0, 6)
    .join("\n");
}
