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
import type { GroupSenderRole } from "./group-sender.ts";
import type { SharedMemoryItem } from "../carmen/shared-memory.ts";
import { sharedMemorySection } from "./prompt-memory.ts";
import { oneThreadSection } from "./prompt-thread.ts";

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
  /** Set for a group message: who its author is; the answer is read by the whole group. */
  groupSenderRole?: GroupSenderRole;
  supabaseProjectRef: string;
  /** Files the user sent with the request, as links that expire. */
  files?: ReadonlyArray<ProjectFile>;
  /** The user sent a voice note on WhatsApp; the answer is still text unless they ask to hear it. */
  voiceNote?: boolean;
  /** The owner's shared memory; only on the route owner's own requests, null on any other. */
  sharedMemory?: ReadonlyArray<SharedMemoryItem> | null;
  /** The project's own id (chan_…), which its memory calls take; null when the route has none. */
  projectId?: string | null;
}): string {
  const from = args.callerName ? ` from ${args.callerName}` : "";
  const project = args.supabaseProjectRef
    ? ` (Supabase project ${args.supabaseProjectRef})`
    : "";
  return [
    args.content,
    ...filesSection(args.files ?? []),
    ...(args.sharedMemory
      ? sharedMemorySection(args.sharedMemory, args.projectId ?? null)
      : []),
    ...(args.sharedMemory && !args.groupSenderRole
      ? oneThreadSection(args.projectId ?? null)
      : []),
    "",
    `--- AIOS · Carmen ${args.label} ---`,
    `Sent through Carmen${from}, via ${CHANNEL_NAME[args.channel]}.`,
    ...groupSection(args.groupSenderRole),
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
    'Answers go as text. Only when the user asks to hear one (for example "תקריאי לי" or',
    '"תעני בקול"), send it with voice = true and AIOS speaks it as a voice note:',
    `select public.claude_project_reply('${args.requestId}'::uuid, '<your answer>', '{}'::text[], true);`,
    ...voiceNoteSection(args.voiceNote === true),
    "To write to the owner later without a new request, run (true as the last argument speaks",
    "it, again only when asked):",
    `select public.claude_project_notify('${args.routeId}'::uuid, '<message>', false);`,
    "",
    `route_id: ${args.routeId}. Keep it in this project's memory: a new coordinator of this`,
    "project takes Carmen's requests over by running, with its own session id,",
    `select public.claude_project_attach('${args.routeId}'::uuid, '<session id>');`,
  ].join("\n");
}

/** What the author is to the project, in the words the group rules use. */
const GROUP_ROLE_NAME: Record<GroupSenderRole, string> = {
  owner: "the owner of this project",
  team: "a member of the agency's team, not the owner",
  client: "a client's contact, not the owner",
  unknown: "someone AIOS does not know, not the owner",
};

/**
 * For a group message: the answer is read by everyone in the group, so it holds nothing
 * sensitive, and only the owner's own words may start a change.
 */
function groupSection(role: GroupSenderRole | undefined): Array<string> {
  if (!role) {
    return [];
  }
  return [
    `This came from a WhatsApp group; its author is ${GROUP_ROLE_NAME[role]}.`,
    "Every member of the group reads your answer. Keep out of it anything sensitive: other",
    "clients' or organizations' data, money and pricing, credentials and keys, phone numbers,",
    "personal details, and internal notes about people. Answer only about this group's own work.",
    ...(role === "owner"
      ? []
      : [
          "Only the owner may start a change. For anything that writes or sends (Production data,",
          "messages to clients or other people, deploys, merges, deletions, spending), tell the",
          "author the owner must approve, and ask the owner with claude_project_notify below.",
        ]),
  ];
}

/** The project ref of a https://<ref>.supabase.co URL, "" for any other address. */
export function projectRefOf(url: string | undefined): string {
  return url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? "";
}

/** For a voice-note request: the answer goes back as a voice note too (David, 11.12). */
function voiceNoteSection(voiceNote: boolean): Array<string> {
  if (!voiceNote) {
    return [];
  }
  return [
    "The user sent this as a voice note, so your answer goes back as a voice note with its",
    "text, even without voice = true; pass voice = false only for an answer that must stay written.",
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
