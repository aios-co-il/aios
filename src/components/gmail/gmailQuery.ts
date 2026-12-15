import type { DateRange } from "react-day-picker";
import { buildDateQuery } from "./gmailFormat";
import type {
  EmailMessage,
  GmailCategory,
  GmailCategoryRule,
  MessageCategoryMap,
} from "./gmailTypes";

/** What the inbox is filtered by. */
export interface InboxFilter {
  activeSearch: string;
  dateRange: DateRange | undefined;
  categoryId: string | null;
}

/** The search and labels gmail-api lists by. */
export interface InboxQuery {
  query: string;
  labelIds: Array<string> | undefined;
}

/**
 * A category backed by a Gmail label filters by that label; otherwise its
 * subject rules become the search. Without a category, the user's allowed
 * labels and the date range and search text apply.
 */
export function buildInboxQuery(
  filter: InboxFilter,
  categories: Array<GmailCategory>,
  categoryRules: Array<GmailCategoryRule>,
  allowedLabels: Array<string>,
): InboxQuery {
  const labelId = categoryLabelId(filter.categoryId, categories);
  const subjectQuery = labelId
    ? null
    : categorySubjectQuery(filter.categoryId, categoryRules);
  return {
    query: subjectQuery
      ? filter.activeSearch
        ? `(${subjectQuery}) ${filter.activeSearch}`
        : subjectQuery
      : joinDateAndSearch(filter),
    labelIds: labelId ? [labelId] : nonEmptyLabels(allowedLabels),
  };
}

/** The Gmail label behind the chosen category, if it has one. */
function categoryLabelId(
  categoryId: string | null,
  categories: Array<GmailCategory>,
): string | null {
  if (!categoryId) {
    return null;
  }
  const cat = categories.find((c) => c.id === categoryId);
  return cat?.gmail_label_id || null;
}

/** An OR of the category's subject rules, or null when it has none. */
function categorySubjectQuery(
  categoryId: string | null,
  categoryRules: Array<GmailCategoryRule>,
): string | null {
  if (!categoryId || categoryRules.length === 0) {
    return null;
  }
  const rulesForCategory = categoryRules.filter(
    (r) => r.category_id === categoryId,
  );
  if (rulesForCategory.length === 0) {
    return null;
  }
  return rulesForCategory
    .map((r) => `subject:"${r.subject_pattern}"`)
    .join(" OR ");
}

/** The date-range search followed by the search text. */
function joinDateAndSearch(filter: InboxFilter): string {
  const dateQ = buildDateQuery(filter.dateRange);
  if (dateQ && filter.activeSearch) {
    return `${dateQ} ${filter.activeSearch}`;
  }
  return dateQ || filter.activeSearch;
}

/** Allowed labels without blanks, or undefined so gmail-api lists every label. */
function nonEmptyLabels(
  allowedLabels: Array<string>,
): Array<string> | undefined {
  const normalized = allowedLabels.filter((id) => id.trim() !== "");
  return normalized.length > 0 ? normalized : undefined;
}

/** Saved categories, plus the rule category of each listed message that has none saved. */
export function withRuleCategories(
  saved: MessageCategoryMap,
  messages: Array<EmailMessage> | undefined,
  categoryRules: Array<GmailCategoryRule>,
): MessageCategoryMap {
  const map: MessageCategoryMap = { ...saved };
  if (messages && categoryRules.length > 0) {
    for (const msg of messages) {
      if (!map[msg.id]) {
        const subjectLower = (msg.subject || "").toLowerCase().trim();
        const matchingRule = categoryRules.find(
          (r) => r.subject_pattern === subjectLower,
        );
        if (matchingRule) {
          map[msg.id] = [matchingRule.category_id];
        }
      }
    }
  }
  return map;
}

/**
 * Listed messages without blocked senders. Category views need no local
 * filter: the Gmail query already filters by subject rules or label.
 */
export function withoutBlockedSenders(
  messages: Array<EmailMessage> | undefined,
  blockedSenders: Array<string>,
): Array<EmailMessage> {
  if (!messages) {
    return [];
  }
  return messages.filter((m) => {
    const fromEmail =
      m.from.match(/<(.+?)>/)?.[1]?.toLowerCase() || m.from.toLowerCase();
    return !blockedSenders.includes(fromEmail);
  });
}
