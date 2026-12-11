// Markdown → WordprocessingML paragraphs for the summary DOCX (./docx.ts). Pure.

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function markdownToDocxParagraphs(md: string): string {
  const lines = md.split("\n");
  let paragraphs = "";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    // Heading 1
    if (/^# (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^# /, "");
      paragraphs += makeParagraph(text, "Heading1");
      continue;
    }
    // Heading 2
    if (/^## (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^## /, "");
      paragraphs += makeParagraph(text, "Heading2");
      continue;
    }
    // Heading 3
    if (/^### (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^### /, "");
      paragraphs += makeParagraph(text, "Heading3");
      continue;
    }
    // Bullet list
    if (/^[-*] (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^[-*] /, "");
      paragraphs += makeListParagraph(text);
      continue;
    }
    // Numbered list
    if (/^\d+\. (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^\d+\. /, "");
      paragraphs += makeListParagraph(text);
      continue;
    }
    // Blockquote
    if (/^> (.+)$/.test(trimmed)) {
      const text = trimmed.replace(/^> /, "");
      paragraphs += makeBlockquote(text);
      continue;
    }
    // Regular paragraph
    paragraphs += makeParagraph(trimmed, "Normal");
  }

  return paragraphs;
}

function makeRuns(text: string): string {
  // Handle **bold** and *italic* inline formatting
  let runs = "";
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  for (const part of parts) {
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

export function makeParagraph(text: string, style: string): string {
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/><w:bidi/></w:pPr>${makeRuns(text)}</w:p>`;
}

function makeListParagraph(text: string): string {
  return `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:bidi/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${makeRuns(text)}</w:p>`;
}

function makeBlockquote(text: string): string {
  return `<w:p><w:pPr><w:pStyle w:val="Normal"/><w:bidi/><w:ind w:right="720"/><w:pBdr><w:right w:val="single" w:sz="12" w:space="4" w:color="3B82F6"/></w:pBdr></w:pPr>${makeRuns(text)}</w:p>`;
}
