import { assertEquals } from "jsr:@std/assert@1";

import {
  createDocxHyperlinkRegistry,
  makeParagraph,
  parseMarkdownHyperlink,
} from "./docx-paragraphs.ts";

Deno.test("parseMarkdownHyperlink keeps URLs that contain )", () => {
  const url = "https://example.com/path/file(name).pdf";
  const token = `[קישור](${url})`;
  const parsed = parseMarkdownHyperlink(token, 0);
  assertEquals(parsed?.url, url);
});

Deno.test(
  "parseMarkdownHyperlink rejects unsafe schemes but allows mailto",
  () => {
    assertEquals(parseMarkdownHyperlink("[x](javascript:alert(1))", 0), null);
    assertEquals(
      parseMarkdownHyperlink("[m](mailto:a@b.c)", 0)?.url,
      "mailto:a@b.c",
    );
  },
);

Deno.test("makeParagraph registers only http(s) hyperlinks", () => {
  const links = createDocxHyperlinkRegistry();
  const xml = makeParagraph(
    "ראה [אתר](https://aios.co.il/x) ו-[זה לא](javascript:1)",
    "Normal",
    links,
  );
  assertEquals(xml.includes("w:hyperlink"), true);
  assertEquals(links.relationshipXml().includes("javascript"), false);
});
