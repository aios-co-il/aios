import { z } from "npm:zod@3.25.76";
import { json } from "../_shared/http/cors-json.ts";

const requestSchema = z.object({
  tenant_id: z.string().uuid(),
  path: z.string().max(300),
});

/** A call's file name; recordings the user keeps in the same folder are named without "call-". */
const CALL_FILE = /^call-\d{1,16}\.[a-z0-9]{1,5}$/;

export type PhoneCallDeps = {
  caller: (authorization: string) => Promise<{ id: string } | null>;
  /** The organization the user works in, checked for membership. */
  tenantOf: (userId: string, requested: string) => Promise<string | undefined>;
  /** Why the user may not transcribe now, or null. */
  refusal: (
    userId: string,
  ) => Promise<{ status: number; error: string } | null>;
  transcribe: (path: string, tenantId: string) => Promise<string>;
  remove: (path: string) => Promise<void>;
};

/**
 * Answers the text of a call the Android app uploaded to the caller's own folder. The file is
 * removed whatever happened, and no recording row is made: the call never reaches the
 * recordings screen.
 */
export async function handlePhoneCall(
  request: Request,
  deps: PhoneCallDeps,
): Promise<Response> {
  const caller = await deps.caller(request.headers.get("Authorization") ?? "");
  if (!caller) {
    return json({ error: "unauthorized" }, 401);
  }
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return json({ error: "invalid_request" }, 400);
  }

  const { path } = body.data;
  const tenantId = await deps.tenantOf(caller.id, body.data.tenant_id);
  if (!tenantId) {
    return json({ error: "tenant_membership_required" }, 403);
  }
  if (!isOwnCallFile(path, tenantId, caller.id)) {
    console.warn("[transcribe-phone-call] not the caller's call", { tenantId });
    return json({ error: "not_your_call" }, 403);
  }

  try {
    const refused = await deps.refusal(caller.id);
    if (refused) {
      console.warn("[transcribe-phone-call] rejected:", refused.error);
      return json({ error: refused.error }, refused.status);
    }
    return json({ text: await deps.transcribe(path, tenantId) });
  } finally {
    await deps.remove(path).catch((e) => {
      console.error("[transcribe-phone-call] the file was left", path, e);
    });
  }
}

/** Whether the path is a call in the user's app folder (`carmen_app_recordings_folder`). */
function isOwnCallFile(
  path: string,
  tenantId: string,
  userId: string,
): boolean {
  const folder = `${tenantId}/app/${userId}/`;
  return path.startsWith(folder) && CALL_FILE.test(path.slice(folder.length));
}
