import type { Tables } from "@/integrations/supabase/types";

/** One message as gmail-api returns it in a list or a single read. */
export interface EmailMessage {
  id: string;
  threadId: string;
  snippet: string;
  labelIds: Array<string>;
  from: string;
  to: string;
  subject: string;
  date: string;
  isUnread: boolean;
  body?: string;
}

/** A page of messages from gmail-api's list action. */
export interface EmailPage {
  messages: Array<EmailMessage>;
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

/** A user-defined inbox category, optionally backed by a Gmail label. */
export type GmailCategory = Tables<"gmail_categories">;

/** A subject that files its messages under a category. */
export interface GmailCategoryRule {
  subject_pattern: string;
  category_id: string;
}

/** Messages filed under each category, by message id. */
export type MessageCategoryMap = Record<string, Array<string>>;
