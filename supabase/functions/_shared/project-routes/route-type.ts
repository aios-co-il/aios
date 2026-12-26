// In a file of its own so the app can import it without the Deno client.

/** A carmen_project_routes row, as the server reads it (aios#1624). */
export type ProjectRoute = {
  id: string;
  tenant_id: string;
  owner_user_id: string;
  trigger_word: string;
  aliases: Array<string>;
  label: string;
  description: string | null;
  cloud_session_id: string;
  /** The Claude project (chan_…) the session belongs to; null when it is not recorded. */
  claude_project_id?: string | null;
  allowed_phones: Array<string>;
  /** The symbol its replies open with; null shows the default. */
  emoji: string | null;
  /** The owner's private messages that name no project and not Carmen go here (aios#1736). */
  is_default: boolean;
  /** What the route's messages run on: "claude" (the project), "cursor" or "grok" (engine.ts). */
  engine: string;
  grok_webhook_url: string | null;
  grok_webhook_auth: string | null;
  grok_webhook_signature_header: string | null;
};
