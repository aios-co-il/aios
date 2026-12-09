/**
 * The message a Claude project receives from Carmen (aios#1624): the user's words, then how to
 * answer. The answer goes through claude_project_reply on the same Supabase project, which
 * writes it to the conversation that asked and sends it to the WhatsApp chat it came from. Pure.
 */

/** Where a request came from, in the words the project reads. */
const CHANNEL_NAME = {
  app: "the AIOS app (chat or voice)",
  whatsapp: "WhatsApp",
} as const;

import type { ProjectFile } from "./files.ts";

/** The prompt sent into the project's session. */
export function buildProjectPrompt(args: {
  label: string;
  content: string;
  requestId: string;
  routeId: string;
  conversationId: string;
  tenantId: string;
  channel: keyof typeof CHANNEL_NAME;
  callerName: string | null;
  supabaseProjectRef: string;
  /** Files the user sent with the request, as links that expire. */
  files?: ReadonlyArray<ProjectFile>;
  /** The user sent a voice note on WhatsApp: the answer is spoken by default. */
  voiceNote?: boolean;
}): string {
  const from = args.callerName ? ` from ${args.callerName}` : "";
  const project = args.supabaseProjectRef
    ? ` (Supabase project ${args.supabaseProjectRef})`
    : "";
  return [
    args.content,
    ...filesSection(args.files ?? []),
    "",
    `--- AIOS · Carmen ${args.label} ---`,
    `Sent through Carmen${from}, via ${CHANNEL_NAME[args.channel]}.`,
    `request_id: ${args.requestId}`,
    `conversation_id: ${args.conversationId}`,
    `tenant_id: ${args.tenantId}`,
    "",
    `Answer in Hebrew. To reply into that Carmen conversation${project}, run:`,
    `select public.claude_project_reply('${args.requestId}'::uuid, '<your answer>');`,
    "Double any single quote inside the answer. You may call it more than once (a short",
    "acknowledgement, then the result); each call shows in the chat and goes back to the",
    "channel the request came from.",
    "To send files back (pictures, voice notes, videos or PDFs; up to 4, 16 MB each), pass",
    "their public https links as a third argument:",
    `select public.claude_project_reply('${args.requestId}'::uuid, '<your answer>', array['https://...']::text[]);`,
    "To answer as a WhatsApp voice note, send the text with voice = true; AIOS speaks it:",
    `select public.claude_project_reply('${args.requestId}'::uuid, '<your answer>', '{}'::text[], true);`,
    ...voiceNoteSection(args.requestId, args.voiceNote === true),
    "To write to the owner later without a new request (also as voice), run:",
    `select public.claude_project_notify('${args.routeId}'::uuid, '<message>', true);`,
    "",
    `route_id: ${args.routeId}. Keep it in this project's memory: a new coordinator of this`,
    "project takes Carmen's requests over by running, with its own session id,",
    `select public.claude_project_attach('${args.routeId}'::uuid, '<session id>');`,
  ].join("\n");
}

/** The project ref of a https://<ref>.supabase.co URL, "" for any other address. */
export function projectRefOf(url: string | undefined): string {
  return url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? "";
}

/** For a voice-note request: the answer is spoken unless the user asked for text. */
function voiceNoteSection(
  requestId: string,
  voiceNote: boolean,
): Array<string> {
  if (!voiceNote) {
    return [];
  }
  return [
    "The user sent this as a voice note, so every answer to it goes back as a voice note with",
    "its text. Only when they asked for a text answer, pass voice = false:",
    `select public.claude_project_reply('${requestId}'::uuid, '<your answer>', '{}'::text[], false);`,
  ];
}

/** The files the user sent, one link each, or nothing when there are none. */
function filesSection(files: ReadonlyArray<ProjectFile>): Array<string> {
  if (files.length === 0) {
    return [];
  }
  return [
    "",
    "Files the user sent (each link works for 24 hours; download a file before you use it):",
    ...files.map((file) => `- ${file.name}: ${file.url}`),
  ];
}
