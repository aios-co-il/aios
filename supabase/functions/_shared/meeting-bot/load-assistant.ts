/**
 * How the meeting bot names itself: the organization's identity and persona, not the sender's
 * personal character (AIO-592).
 */
import { loadOrgAssistantName } from "../carmen/load-carmen-agent.ts";
import { personalAssistantName } from "../carmen/assistant-name.ts";
import { loadPersona } from "../carmen/persona-runtime.ts";
import type { DbClient } from "../supabase-clients.ts";

type Db = Pick<DbClient, "from">;

/** The assistant name shown in UI and passed to `meetingBotName` before join. */
export async function loadMeetingBotAssistantName(
  db: Db,
  tenantId: string,
): Promise<string> {
  const [orgName, orgCharacter] = await Promise.all([
    loadOrgAssistantName(db, tenantId),
    loadPersona(db, tenantId, { kind: "organization" }),
  ]);
  return personalAssistantName(orgCharacter?.displayName, orgName);
}
