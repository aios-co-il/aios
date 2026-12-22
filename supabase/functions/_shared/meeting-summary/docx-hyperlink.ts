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

/** `[label](url)` — closing `)` uses the first suffix that forms an allowed URL. */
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
    const after = rest[i + 1];
    if (after !== undefined && /[./A-Za-z0-9_%\-~]/.test(after)) {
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
  let offset = 0;
  while (offset < text.length) {
    const at = text.indexOf("[", offset);
    if (at < 0) {
      runs += renderPlainStyles(text.slice(offset));
      break;
    }
    if (at > offset) {
      runs += renderPlainStyles(text.slice(offset, at));
    }
    const parsed = parseMarkdownHyperlink(text, at);
    if (parsed && links) {
      const relId = links.register(parsed.url);
      if (relId) {
        const labelRuns = makeDocxInlineRuns(parsed.label);
        runs += `<w:hyperlink r:id="${relId}" w:history="1">${labelRuns}</w:hyperlink>`;
      } else {
        runs += renderPlainStyles(parsed.full);
      }
      offset = at + parsed.full.length;
      continue;
    }
    runs += renderPlainStyles(text[at] ?? "");
    offset = at + 1;
  }
  return runs;
}
