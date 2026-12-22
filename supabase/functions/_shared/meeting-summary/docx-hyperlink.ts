const UNSAFE_SCHEMES = new Set(["javascript:", "data:", "file:", "vbscript:"]);

function urlParenDepth(url: string): number {
  let depth = 0;
  for (const ch of url) {
    if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
    }
  }
  return depth;
}

function isAllowedHyperlinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("//")) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (UNSAFE_SCHEMES.has(protocol)) {
      return false;
    }
    return (
      protocol === "http:" || protocol === "https:" || protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

/** `[label](url)` — the first `)` that leaves the URL's own parentheses balanced closes it. */
export function parseMarkdownHyperlink(
  text: string,
  bracketIndex: number,
): { full: string; label: string; url: string } | null {
  if (text[bracketIndex] !== "[") {
    return null;
  }
  const labelEnd = text.indexOf("]", bracketIndex + 1);
  if (labelEnd < 0 || text[labelEnd + 1] !== "(") {
    return null;
  }
  const urlStart = labelEnd + 2;
  const rest = text.slice(urlStart);
  if (rest.length === 0) {
    return null;
  }
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] !== ")") {
      continue;
    }
    const candidate = rest.slice(0, i);
    if (!isAllowedHyperlinkUrl(candidate) || urlParenDepth(candidate) !== 0) {
      continue;
    }
    return {
      full: text.slice(bracketIndex, urlStart + i + 1),
      label: text.slice(bracketIndex + 1, labelEnd),
      url: candidate,
    };
  }
  return null;
}

export function registerDocxHyperlinkUrl(
  urls: Array<string>,
  url: string,
): string {
  if (!isAllowedHyperlinkUrl(url)) {
    return "";
  }
  const existing = urls.indexOf(url);
  if (existing >= 0) {
    return `rId${existing + 3}`;
  }
  urls.push(url);
  return `rId${urls.length + 2}`;
}

export type DocxHyperlinkSink = { register(url: string): string };

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPlainStyles(chunk: string): string {
  let runs = "";
  const parts = chunk.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  for (const part of parts) {
    if (part === "") {
      continue;
    }
    if (/^\*\*(.+)\*\*$/.test(part)) {
      const inner = part.replace(/^\*\*|\*\*$/g, "");
      runs += `<w:r><w:rPr><w:b/><w:bCs/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(inner)}</w:t></w:r>`;
      continue;
    }
    if (/^\*(.+)\*$/.test(part)) {
      const inner = part.replace(/^\*|\*$/g, "");
      runs += `<w:r><w:rPr><w:i/><w:iCs/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(inner)}</w:t></w:r>`;
      continue;
    }
    runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(part)}</w:t></w:r>`;
  }
  return runs;
}

export function makeDocxInlineRuns(
  text: string,
  links?: DocxHyperlinkSink,
): string {
  let runs = "";
  // Text up to the next link is rendered in one piece, so other brackets do not split its styles.
  let plainStart = 0;
  let at = links ? text.indexOf("[") : -1;
  while (links && at >= 0) {
    const parsed = parseMarkdownHyperlink(text, at);
    const relId = parsed && links.register(parsed.url);
    if (parsed && relId) {
      runs += renderPlainStyles(text.slice(plainStart, at));
      runs += `<w:hyperlink r:id="${relId}" w:history="1">${makeDocxInlineRuns(parsed.label)}</w:hyperlink>`;
      plainStart = at + parsed.full.length;
    }
    at = text.indexOf("[", parsed ? at + parsed.full.length : at + 1);
  }
  return runs + renderPlainStyles(text.slice(plainStart));
}
