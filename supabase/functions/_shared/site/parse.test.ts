import { assertEquals } from "jsr:@std/assert@1";
import {
  choice,
  group,
  list,
  longText,
  numberIn,
  optional,
  text,
  toggle,
  variants,
} from "./build.ts";
import { parseField } from "./parse.ts";

const card = group("card", {
  title: text("title", 20),
  note: optional(longText("note", 40)),
  tone: choice("tone", [
    { value: "up", label: "up" },
    { value: "down", label: "down" },
  ]),
  open: toggle("open"),
  bars: list("bars", numberIn("bar", { min: 0, max: 100, step: 1 }), {
    min: 1,
    max: 3,
  }),
});

const good = { title: "שלום", tone: "up", open: true, bars: [10, 90] };

/** The issues of a failed parse as `path: message` lines, or none when it passed. */
function issuesOf(result: ReturnType<typeof parseField>): Array<string> {
  return result.ok
    ? []
    : result.issues.map((issue) => `${issue.path}: ${issue.message}`);
}

Deno.test("content that fits its fields passes unchanged", () => {
  assertEquals(parseField(card, good), { ok: true, value: good });
});

Deno.test("a key the fields do not name is dropped", () => {
  const result = parseField(card, { ...good, html: "<script>" });

  assertEquals(result, { ok: true, value: good });
});

Deno.test("an optional field may be missing, a required one may not", () => {
  const untitled = { tone: "up", open: true, bars: [10] };

  assertEquals(parseField(card, { ...good, note: "שורה\nשנייה" }).ok, true);
  assertEquals(issuesOf(parseField(card, untitled)), ["title: expected text"]);
});

Deno.test("each wrong value is reported at its own path", () => {
  const result = parseField(card, {
    title: "כותרת\nבשתי שורות",
    tone: "sideways",
    open: "yes",
    bars: [10, 400],
  });

  assertEquals(issuesOf(result), [
    "title: expected a single line",
    "tone: expected one of the listed options",
    "open: expected true or false",
    "bars[1]: expected 0 to 100",
  ]);
});

Deno.test("a text or a list outside its size is refused", () => {
  const long = parseField(card, { ...good, title: "א".repeat(21) });
  const empty = parseField(card, { ...good, bars: [] });

  assertEquals(issuesOf(long), ["title: expected 1 to 20 characters"]);
  assertEquals(issuesOf(empty), ["bars: expected 1 to 3 entries"]);
});

Deno.test("a value that is not a group is reported at the root", () => {
  assertEquals(issuesOf(parseField(card, null)), ["(root): expected a group"]);
  assertEquals(issuesOf(parseField(card, [good])), [
    "(root): expected a group",
  ]);
});

const screen = variants("screen", "kind", {
  chat: group("chat", { note: text("note") }),
  rows: group("rows", { rows: list("rows", text("row")) }),
});

Deno.test("a variant is read by the group its tag names", () => {
  const chat = { kind: "chat", note: "נשלח" };

  assertEquals(parseField(screen, chat), { ok: true, value: chat });
  assertEquals(issuesOf(parseField(screen, { kind: "rows", rows: [1] })), [
    "rows[0]: expected text",
  ]);
});

Deno.test("an unknown variant is refused", () => {
  assertEquals(issuesOf(parseField(screen, { kind: "html", note: "x" })), [
    "kind: expected one of the known kinds",
  ]);
});
