import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";
import type { EmailMessage } from "./gmailTypes";

/** Who the inbox belongs to, while the page may still be loading them. */
export interface CurrentOwner {
  tenantId: string | null | undefined;
  userId: string | null | undefined;
}

/** Who the inbox belongs to, for a write. */
interface InboxOwner {
  tenantId: string;
  userId: string;
}

/** The tenant and user a write is keyed by, or a clear error when either is missing. */
export function writeOwner(current: CurrentOwner): InboxOwner {
  if (!current.userId) {
    throw new Error("No signed-in user");
  }
  return {
    tenantId: requireTenantId(current.tenantId),
    userId: current.userId,
  };
}

/** Adds one address to the user's blocked senders. */
export function insertBlockedSender(owner: InboxOwner, email: string) {
  return supabase.from("gmail_blocked_senders").insert({
    tenant_id: owner.tenantId,
    user_id: owner.userId,
    email_address: email.toLowerCase(),
  });
}

/** Files one message under a category. */
export function fileMessage(
  owner: InboxOwner,
  messageId: string,
  categoryId: string,
) {
  return supabase.from("gmail_message_categories").upsert(
    {
      tenant_id: owner.tenantId,
      user_id: owner.userId,
      message_id: messageId,
      category_id: categoryId,
    },
    { onConflict: "user_id,message_id,category_id" },
  );
}

/** Lists up to 500 messages with exactly this subject. */
async function listBySubject(subject: string): Promise<Array<EmailMessage>> {
  const searchRes = await supabase.functions.invoke("gmail-api", {
    body: { action: "list", query: `subject:"${subject}"`, maxResults: 500 },
  });
  return searchRes.data?.messages || [];
}

/** Blocks the sender, then every other sender of a message with the same subject. */
export async function blockSenderAndSubject(
  owner: InboxOwner,
  email: string,
  subject: string | undefined,
) {
  await insertBlockedSender(owner, email);

  if (subject) {
    try {
      const allMatching = await listBySubject(subject);
      const uniqueEmails = new Set<string>([email.toLowerCase()]);

      for (const m of allMatching) {
        if (m.from) {
          const senderEmail =
            m.from.match(/<([^>]+)>/)?.[1] || m.from.split(/\s/).pop() || "";
          if (senderEmail && !uniqueEmails.has(senderEmail.toLowerCase())) {
            uniqueEmails.add(senderEmail.toLowerCase());
            await insertBlockedSender(owner, senderEmail).then(() => {}); // ignore duplicates
          }
        }
      }
    } catch (e) {
      console.error("Error searching related senders:", e);
    }
  }
}

/**
 * Files the message under the category, saves its subject as a rule for
 * future auto-categorization, and files every other message with that subject.
 */
export async function fileSubject(
  owner: InboxOwner,
  msg: EmailMessage | undefined,
  messageId: string,
  categoryId: string,
) {
  const subjectLower = (msg?.subject || "").toLowerCase().trim();

  await fileMessage(owner, messageId, categoryId);

  if (subjectLower) {
    const { error: ruleError } = await supabase
      .from("gmail_category_rules")
      .upsert(
        {
          tenant_id: owner.tenantId,
          user_id: owner.userId,
          subject_pattern: subjectLower,
          category_id: categoryId,
        },
        { onConflict: "user_id,subject_pattern" },
      );
    if (ruleError) {
      console.error("Error upserting category rule:", ruleError);
    }
  }

  if (subjectLower) {
    try {
      const allMatching = await listBySubject(msg?.subject || "");
      for (const m of allMatching) {
        if (m.id !== messageId) {
          await fileMessage(owner, m.id, categoryId);
        }
      }
    } catch (err) {
      console.error("Failed to search for matching emails:", err);
    }
  }
}
