// The messages a held follow-up shows its approver, and the digest that notices an edit.
import {
  type FollowUpStep,
  stepConfig,
} from "../_shared/automation-delay/follow-up-sends.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** A digest of what the steps send and to whom, to notice an edit after approval. */
export async function sendsFingerprint(
  sends: Array<FollowUpStep>,
  texts: Array<string>,
): Promise<string> {
  const content = sends
    .map((step, index) =>
      JSON.stringify([
        step.id,
        step.action_type,
        step.configuration,
        texts[index],
      ]),
    )
    .sort();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(content)),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Each message's text as written in the step or its template, variables unfilled. */
export async function messageTexts(
  db: DbClient,
  tenantId: string,
  sends: Array<FollowUpStep>,
): Promise<Array<string>> {
  const configs = sends.map(stepConfig);
  const ids = configs.map((config) => config.template_id).filter(isText);
  const templates = new Map<string, string>();
  if (ids.length > 0) {
    const { data, error } = await db
      .from("message_templates")
      .select("id, name, body_text")
      .eq("tenant_id", tenantId)
      .in("id", ids);
    if (error) {
      throw error;
    }
    for (const one of data) {
      templates.set(one.id, one.body_text || one.name);
    }
  }
  return configs.map((config, index) => {
    const template = templates.get(String(config.template_id));
    const texts = [
      template,
      config.message_template,
      config.body_template,
      config.subject_template,
    ];
    return texts.find(isText) ?? `שליחה: ${sends[index].action_type}`;
  });
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}
