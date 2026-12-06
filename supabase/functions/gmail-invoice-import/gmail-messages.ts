import { z } from "npm:zod@3.25.76";

const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

/** A message part as Gmail's format=full returns it. */
export type GmailPart = {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: Array<{ name: string; value: string }>;
  body?: { attachmentId?: string; data?: string; size?: number };
  parts?: Array<GmailPart>;
};

/** A full message: its id and MIME tree. */
export type GmailMessage = { id: string; payload: GmailPart };

const partSchema: z.ZodType<GmailPart> = z.lazy(() =>
  z.object({
    partId: z.string().optional(),
    mimeType: z.string().optional(),
    filename: z.string().optional(),
    headers: z
      .array(z.object({ name: z.string(), value: z.string() }))
      .optional(),
    body: z
      .object({
        attachmentId: z.string().optional(),
        data: z.string().optional(),
        size: z.number().optional(),
      })
      .optional(),
    parts: z.array(partSchema).optional(),
  }),
);

const messageSchema = z.object({ id: z.string(), payload: partSchema });

const labelsSchema = z.object({
  labels: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
});

const messageListSchema = z.object({
  messages: z.array(z.object({ id: z.string() })).default([]),
  nextPageToken: z.string().optional(),
});

/** The id of the label with this name (case and spaces ignored), or null. */
export async function findLabelId(
  accessToken: string,
  labelName: string,
): Promise<string | null> {
  const { labels } = labelsSchema.parse(await gmailGet(accessToken, "/labels"));
  const wanted = normalizeLabel(labelName);

  return (
    labels.find((label) => normalizeLabel(label.name) === wanted)?.id ?? null
  );
}

/** Ids of messages under the label received in the last `days` days, newest first, at most `limit`. */
export async function listLabelMessageIds(
  accessToken: string,
  labelId: string,
  days: number,
  limit: number,
): Promise<Array<string>> {
  const ids: Array<string> = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      labelIds: labelId,
      q: `newer_than:${days}d`,
      maxResults: "100",
    });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }
    const page = messageListSchema.parse(
      await gmailGet(accessToken, `/messages?${params}`),
    );
    ids.push(...page.messages.map((message) => message.id));
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < limit);

  return ids.slice(0, limit);
}

/** The full message. */
export async function getMessage(
  accessToken: string,
  messageId: string,
): Promise<GmailMessage> {
  return messageSchema.parse(
    await gmailGet(accessToken, `/messages/${messageId}?format=full`),
  );
}

/** A header of the message, or "" when it has none. */
export function messageHeader(message: GmailMessage, name: string): string {
  const wanted = name.toLowerCase();

  return (
    message.payload.headers?.find(
      (header) => header.name.toLowerCase() === wanted,
    )?.value ?? ""
  );
}

/** The sender's address, lowercased. */
export function senderEmail(from: string): string {
  return (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase();
}

/** The sender's display name without quotes, or "" when the header has only an address. */
export function senderName(from: string): string {
  const name = from.replace(/<[^>]*>/, "").trim();

  return name.replace(/^"(.*)"$/, "$1").trim();
}

/** Calls the Gmail API read endpoint and returns its JSON, throwing on an error status. */
async function gmailGet(accessToken: string, path: string): Promise<unknown> {
  const response = await fetch(`${GMAIL_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Gmail read failed: ${response.status}`);
  }

  return response.json();
}

/** A label name compared without case or surrounding spaces. */
function normalizeLabel(name: string): string {
  return name.trim().toLowerCase();
}
