import type { DbClient } from "../supabase-clients.ts";
import { MEETING_SUMMARY_SECTION_TEMPLATE } from "../meeting-summary-prompts.ts";

const TRANSCRIPT_INLINE_MAX = 100_000;

export type MeetingGrokClient = {
  id: string;
  name: string;
  emails: Array<string>;
  domains: Array<string>;
};

export type MeetingGrokTeamMember = {
  id: string;
  name: string;
  email: string | null;
};

export type MeetingGrokContext = {
  transcript: string;
  meeting: {
    calendar_title: string | null;
    date: string | null;
    host_email: string | null;
    participants: Array<{ name: string; email: string | null }>;
    recording_info: string;
  };
  title_format: string;
  template_sections: string;
  clients: Array<MeetingGrokClient>;
  team_members: Array<MeetingGrokTeamMember>;
};

function emailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) {
    return null;
  }
  return email.slice(at + 1).toLowerCase();
}

/** Catalog and meeting metadata the Grok routine needs for client matching and the template. */
export async function buildMeetingGrokContext(
  sb: DbClient,
  args: {
    tenantId: string;
    transcript: string;
    recordingInfo: string;
    recording: {
      meeting_topic: string | null;
      start_time: string | null;
      host_email: string | null;
    };
  },
): Promise<MeetingGrokContext> {
  const [{ data: clients }, { data: campaigners }] = await Promise.all([
    sb
      .from("clients")
      .select("id, name, email, contact_email")
      .eq("tenant_id", args.tenantId),
    sb
      .from("campaigners")
      .select("id, full_name, email")
      .eq("tenant_id", args.tenantId)
      .eq("active", true),
  ]);

  const clientIds = (clients || []).map((c) => c.id);
  const contacts = clientIds.length
    ? (
        await sb
          .from("client_contacts")
          .select("client_id, email")
          .eq("tenant_id", args.tenantId)
          .in("client_id", clientIds)
      ).data
    : [];

  const contactsByClient = new Map<string, Array<string>>();
  for (const row of contacts || []) {
    const email = row.email?.trim();
    if (!email) {
      continue;
    }
    const list = contactsByClient.get(row.client_id) || [];
    list.push(email);
    contactsByClient.set(row.client_id, list);
  }

  const clientRows: Array<MeetingGrokClient> = (clients || []).map((c) => {
    const emails = new Set<string>();
    if (c.email?.trim()) {
      emails.add(c.email.trim().toLowerCase());
    }
    if (c.contact_email?.trim()) {
      emails.add(c.contact_email.trim().toLowerCase());
    }
    for (const e of contactsByClient.get(c.id) || []) {
      emails.add(e.toLowerCase());
    }
    const domains = new Set<string>();
    for (const e of emails) {
      const d = emailDomain(e);
      if (d) {
        domains.add(d);
      }
    }
    return {
      id: c.id,
      name: c.name,
      emails: [...emails],
      domains: [...domains],
    };
  });

  const participants: Array<{ name: string; email: string | null }> = [];
  if (args.recording.host_email?.trim()) {
    participants.push({
      name: args.recording.host_email.split("@")[0] || "מארח",
      email: args.recording.host_email.trim(),
    });
  }

  return {
    transcript: args.transcript,
    meeting: {
      calendar_title: args.recording.meeting_topic,
      date: args.recording.start_time,
      host_email: args.recording.host_email,
      participants,
      recording_info: args.recordingInfo,
    },
    title_format: "<client> | <topic> | dd.mm.yy",
    template_sections: MEETING_SUMMARY_SECTION_TEMPLATE,
    clients: clientRows,
    team_members: (campaigners || []).map((m) => ({
      id: m.id,
      name: m.full_name?.trim() || "איש צוות",
      email: m.email?.trim() || null,
    })),
  };
}

export function transcriptForWebhook(transcript: string): {
  transcript: string | null;
  transcript_via_rpc: boolean;
} {
  if (transcript.length <= TRANSCRIPT_INLINE_MAX) {
    return { transcript, transcript_via_rpc: false };
  }
  return { transcript: null, transcript_via_rpc: true };
}
