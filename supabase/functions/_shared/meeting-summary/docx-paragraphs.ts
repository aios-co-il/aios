// Markdown → WordprocessingML paragraphs for the summary DOCX (./docx.ts). Pure.

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type DocxHyperlinkRegistry = {
  register(url: string): string;
  relationshipXml(): string;
};

/** Assigns rId3+ for external hyperlinks in document.xml.rels. */
export function createDocxHyperlinkRegistry(): DocxHyperlinkRegistry {
  const urls: Array<string> = [];
  return {
    register(url: string): string {
      const existing = urls.indexOf(url);
      if (existing >= 0) {
        return `rId${existing + 3}`;
      }
      urls.push(url);
      return `rId${urls.length + 2}`;
    },
    relationshipXml(): string {
      return urls
        .map(
          (url, index) =>
            `<Relationship Id="rId${index + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXml(url)}" TargetMode="External"/>`,
        )
        .join("");
    },
  };
}

export function markdownToDocxParagraphs(
  md: string,
  links?: DocxHyperlinkRegistry,
): string {
  const lines = md.split("\n");
  let paragraphs = "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    if (/^# (.+)$/.test(trimmed)) {
      paragraphs += makeParagraph(
        trimmed.replace(/^# /, ""),
        "Heading1",
        links,
      );
      continue;
    }
    if (/^## (.+)$/.test(trimmed)) {
      paragraphs += makeParagraph(
        trimmed.replace(/^## /, ""),
        "Heading2",
        links,
      );
      continue;
    }
    if (/^### (.+)$/.test(trimmed)) {
      paragraphs += makeParagraph(
        trimmed.replace(/^### /, ""),
        "Heading3",
        links,
      );
      continue;
    }
    if (/^[-*] (.+)$/.test(trimmed)) {
      paragraphs += makeListParagraph(trimmed.replace(/^[-*] /, ""), links);
      continue;
    }
    if (/^\d+\. (.+)$/.test(trimmed)) {
      paragraphs += makeListParagraph(trimmed.replace(/^\d+\. /, ""), links);
      continue;
    }
    if (/^> (.+)$/.test(trimmed)) {
      paragraphs += makeBlockquote(trimmed.replace(/^> /, ""), links);
      continue;
    }
    paragraphs += makeParagraph(trimmed, "Normal", links);
  }

  return paragraphs;
}

function makeRuns(text: string, links?: DocxHyperlinkRegistry): string {
  let runs = "";
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g);
  for (const part of parts) {
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch && links) {
      const label = linkMatch[1];
      const url = linkMatch[2];
      const relId = links.register(url);
      runs += `<w:hyperlink r:id="${relId}" w:history="1"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(label)}</w:t></w:r></w:hyperlink>`;
      continue;
    }
    if (/^\*\*(.+)\*\*$/.test(part)) {
      const inner = part.replace(/^\*\*|\*\*$/g, "");
      runs += `<w:r><w:rPr><w:b/><w:bCs/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(inner)}</w:t></w:r>`;
    } else if (/^\*(.+)\*$/.test(part)) {
      const inner = part.replace(/^\*|\*$/g, "");
      runs += `<w:r><w:rPr><w:i/><w:iCs/><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(inner)}</w:t></w:r>`;
    } else if (part) {
      runs += `<w:r><w:rPr><w:rtl/></w:rPr><w:t xml:space="preserve">${escapeXml(part)}</w:t></w:r>`;
    }
  }
  return runs;
}

export function makeParagraph(
  text: string,
  style: string,
  links?: DocxHyperlinkRegistry,
): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/><w:bidi/></w:pPr>${makeRuns(text, links)}</w:p>`;
}

function makeListParagraph(
  text: string,
  links?: DocxHyperlinkRegistry,
): string {
  return `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:bidi/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${makeRuns(text, links)}</w:p>`;
}

function makeBlockquote(text: string, links?: DocxHyperlinkRegistry): string {
  return `<w:p><w:pPr><w:pStyle w:val="Normal"/><w:bidi/><w:ind w:right="720"/><w:pBdr><w:right w:val="single" w:sz="12" w:space="4" w:color="3B82F6"/></w:pBdr></w:pPr>${makeRuns(text, links)}</w:p>`;
}
