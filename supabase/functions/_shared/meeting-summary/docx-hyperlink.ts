function isAllowedHyperlinkUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }
  if (/\)\s/.test(trimmed) || trimmed.includes("](") || /[[\]]/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** `[label](https?://…)` — closing `)` may appear inside the URL when it stays a valid URL. */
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
  if (!/^https?:\/\//i.test(rest)) {
    return null;
  }
  let chosen: { url: string; closeIndex: number } | null = null;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] !== ")") {
      continue;
    }
    const candidate = rest.slice(0, i);
    if (!isAllowedHyperlinkUrl(candidate)) {
      continue;
    }
    if (!chosen || candidate.length > chosen.url.length) {
      chosen = { url: candidate, closeIndex: urlStart + i };
    }
  }
  if (!chosen) {
    return null;
  }
  return {
    full: text.slice(bracketIndex, chosen.closeIndex + 1),
    label: text.slice(bracketIndex + 1, labelEnd),
    url: chosen.url,
  };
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

export function makeDocxInlineRuns(
  text: string,
  links?: DocxHyperlinkSink,
): string {
  let runs = "";
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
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
    let offset = 0;
    const chunk = part;
    while (offset < chunk.length) {
      const at = chunk.indexOf("[", offset);
      if (at < 0) {
        const tail = chunk.slice(offset);
        if (tail) {
          runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(tail)}</w:t></w:r>`;
        }
        break;
      }
      if (at > offset) {
        const plain = chunk.slice(offset, at);
        runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(plain)}</w:t></w:r>`;
      }
      const parsed = parseMarkdownHyperlink(chunk, at);
      if (parsed && links) {
        const relId = links.register(parsed.url);
        if (relId) {
          runs += `<w:hyperlink r:id="${relId}" w:history="1"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(parsed.label)}</w:t></w:r></w:hyperlink>`;
        } else {
          runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(parsed.full)}</w:t></w:r>`;
        }
        offset = at + parsed.full.length;
        continue;
      }
      runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(chunk[at] ?? "")}</w:t></w:r>`;
      offset = at + 1;
    }
  }
  return runs;
}
