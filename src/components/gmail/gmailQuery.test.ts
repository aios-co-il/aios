import { describe, expect, it } from "vitest";
import {
  buildInboxQuery,
  withoutBlockedSenders,
  withRuleCategories,
} from "./gmailQuery";
import type { EmailMessage, GmailCategory } from "./gmailTypes";

const labelled = { id: "cat-l", gmail_label_id: "Label_9" } as GmailCategory;
const ruled = { id: "cat-r", gmail_label_id: null } as GmailCategory;
const rules = [
  { subject_pattern: "invoice", category_id: "cat-r" },
  { subject_pattern: "receipt", category_id: "cat-r" },
];
const day = new Date(2026, 11, 31);

describe("buildInboxQuery", () => {
  it("joins the date range and search over the allowed labels", () => {
    expect(
      buildInboxQuery(
        {
          activeSearch: "from:x",
          dateRange: { from: day, to: day },
          categoryId: null,
        },
        [],
        rules,
        ["INBOX", " "],
      ),
    ).toEqual({
      query: "after:2026/12/31 before:2027/1/1 from:x",
      labelIds: ["INBOX"],
    });
  });

  it("filters a labelled category by its label only", () => {
    expect(
      buildInboxQuery(
        { activeSearch: "", dateRange: undefined, categoryId: "cat-l" },
        [labelled, ruled],
        rules,
        ["INBOX"],
      ),
    ).toEqual({ query: "", labelIds: ["Label_9"] });
  });

  it("searches a rule category by its subjects, without the date range", () => {
    expect(
      buildInboxQuery(
        {
          activeSearch: "x",
          dateRange: { from: day, to: day },
          categoryId: "cat-r",
        },
        [labelled, ruled],
        rules,
        [],
      ),
    ).toEqual({
      query: '(subject:"invoice" OR subject:"receipt") x',
      labelIds: undefined,
    });
  });
});

describe("message lists", () => {
  const messages = [
    { id: "1", from: "A <a@x.test>", subject: " Invoice " },
    { id: "2", from: "b@x.test", subject: "Hi" },
  ] as Array<EmailMessage>;

  it("files unsaved messages by an exact subject rule", () => {
    expect(withRuleCategories({ "2": ["cat-l"] }, messages, rules)).toEqual({
      "1": ["cat-r"],
      "2": ["cat-l"],
    });
  });

  it("drops messages from blocked senders, by address", () => {
    expect(
      withoutBlockedSenders(messages, ["a@x.test"]).map((m) => m.id),
    ).toEqual(["2"]);
  });
});
