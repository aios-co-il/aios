import {
  gmailAccessToken,
  gmailTokenSaver,
} from "../_shared/gmail-invoices/gmail-token.ts";
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../_shared/supabase-clients.ts";

/**
 * The caller's own client and a valid Gmail access token for their mailbox.
 * Throws when there is no signed-in user or no connected Gmail.
 */
export async function authenticate(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new Error("No authorization header");
  }

  const anonClient = userClient(authHeader);
  const {
    data: { user },
    error: userError,
  } = await anonClient.auth.getUser();
  if (userError || !user) {
    throw new Error("Unauthorized");
  }

  const service = serviceClient();
  const { data: tokenData, error: tokenError } = await service
    .from("gmail_tokens")
    .select("*")
    .eq("user_id", user.id)
    .single();
  if (tokenError || !tokenData) {
    throw new Error("Gmail not connected");
  }

  const accessToken = await gmailAccessToken(
    tokenData,
    gmailTokenSaver(service),
  );
  return { anonClient, accessToken, userId: user.id };
}

/** The caller's client, which reads suppliers and stores files under RLS. */
export type CallerClient = DbClient;
