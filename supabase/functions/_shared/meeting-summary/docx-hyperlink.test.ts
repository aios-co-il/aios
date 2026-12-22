import { assertEquals } from "jsr:@std/assert@1";

import {
  makeDocxInlineRuns,
  parseMarkdownHyperlink,
  registerDocxHyperlinkUrl,
} from "./docx-hyperlink.ts";

Deno.test(
  "parseMarkdownHyperlink closes at the first allowed URL suffix",
  () => {
    assertEquals(
      parseMarkdownHyperlink("(ראו [a](https://ex.com/x)) וסוף", 5),
      {
        full: "[a](https://ex.com/x)",
        label: "a",
        url: "https://ex.com/x",
      },
    );
  },
);

Deno.test("parseMarkdownHyperlink does not merge adjacent links", () => {
  const text = "[a](https://one.test/a), ראו גם (https://two.test/b)";
  const first = parseMarkdownHyperlink(text, 0);
  assertEquals(first?.url, "https://one.test/a");
  const after = text.slice(first?.full.length ?? 0);
  assertEquals(after.includes("https://two.test/b"), true);
  assertEquals(parseMarkdownHyperlink(after, after.indexOf("https") - 1), null);
});

Deno.test("parseMarkdownHyperlink keeps ) inside valid http URLs", () => {
  const url = "https://example.com/path/file(name).pdf";
  const parsed = parseMarkdownHyperlink(`[קישור](${url})`, 0);
  assertEquals(parsed?.url, url);
});

Deno.test(
  "parseMarkdownHyperlink keeps underscores in URLs (Foo_(bar))",
  () => {
    const url = "https://wiki.test/Foo_(bar)";
    const parsed = parseMarkdownHyperlink(`[wiki](${url})`, 0);
    assertEquals(parsed?.url, url);
  },
);

Deno.test(
  "parseMarkdownHyperlink allows mailto and blocks unsafe schemes",
  () => {
    assertEquals(
      parseMarkdownHyperlink("[e](mailto:user@example.com)", 0)?.url,
      "mailto:user@example.com",
    );
    assertEquals(parseMarkdownHyperlink("[x](javascript:alert(1))", 0), null);
    assertEquals(parseMarkdownHyperlink("[x](data:text/html,hi)", 0), null);
    assertEquals(parseMarkdownHyperlink("[x](file:///etc/passwd)", 0), null);
    assertEquals(parseMarkdownHyperlink("[x](vbscript:msgbox)", 0), null);
    assertEquals(parseMarkdownHyperlink("[x](/relative/path)", 0), null);
    assertEquals(parseMarkdownHyperlink("[x](//evil.example/x)", 0), null);
  },
);

Deno.test(
  "makeDocxInlineRuns links bold labels and URLs containing asterisks",
  () => {
    const urls: Array<string> = [];
    const sink = {
      register: (url: string) => registerDocxHyperlinkUrl(urls, url),
    };
    const xml = makeDocxInlineRuns("[**x**](https://host.test/a*b/path)", sink);
    assertEquals(urls, ["https://host.test/a*b/path"]);
    assertEquals(xml.includes("w:hyperlink"), true);
    assertEquals(xml.includes("<w:b/>"), true);
    assertEquals(xml.includes("x"), true);
  },
);

Deno.test("a link before sentence punctuation is still a link", () => {
  assertEquals(
    parseMarkdownHyperlink("[x](https://example.com).", 0)?.url,
    "https://example.com",
  );
});

Deno.test("brackets that are not a link do not break bold text", () => {
  const sink = { register: () => "rId3" };
  const xml = makeDocxInlineRuns("**Note [important] text**", sink);
  assertEquals(xml.includes("<w:b/>"), true);
  assertEquals(xml.includes("Note [important] text"), true);
  assertEquals(xml.includes("*"), false);
});
