/**
 * Loads the picture the meeting bot joins with: לילו's tile when the sender's character is לילו,
 * else the org's identity avatar when it is a JPEG Recall can use (AIO-592), else the copywriter
 * Mini Me the build derives (AIO-668). Failures are logged
 * and the bot still joins (without a tile picture when nothing works).
 */
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { readAgentIdentity } from "../_shared/carmen/agent-identity.ts";
import { loadCarmenAgent } from "../_shared/carmen/load-carmen-agent.ts";
import { loadMiniMeGender } from "../_shared/carmen/load-minime-gender.ts";
import type { MiniMeGender } from "../_shared/carmen/minime-gender.ts";
import { loadCharacterMeetingBotTile } from "./load-bot-tile.ts";
import { loadServedPicture } from "./load-served-picture.ts";
import { tenantAgentAvatarJpegPath } from "../_shared/meeting-bot/tenant-agent-avatar-jpeg-path.ts";
import type {
  CreateRecallBotOpts,
  RecallBotResponse,
} from "../_shared/recall.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { isJpeg, PICTURE_MAX_BYTES } from "./read-picture-bytes.ts";

export { meetingBotPictureUrl } from "./load-served-picture.ts";

const ENTITY_ATTACHMENTS = "entity-attachments";

interface BotPictureDeps {
  db: Pick<DbClient, "from" | "storage">;
  tenantId: string;
  /** The user who sends the bot; Carmen's tool may send one for nobody. */
  userId: string | null;
  /**
   * The web app's address as this environment configures it (`APP_URL`). The function fetches
   * it, so it never comes from the request: a caller must not choose where the server connects.
   */
  appUrl: string | null | undefined;
  fetch: typeof fetch;
}

/**
 * The org's picture as Recall takes it (base64 JPEG), or null when it cannot be used.
 * Never rejects, so the handler can start it early and await it when the bot is created.
 */
export async function loadMeetingBotPicture(
  deps: BotPictureDeps,
): Promise<string | null> {
  const characterTile = await loadCharacterMeetingBotTile(
    deps.db,
    deps.tenantId,
    deps.userId,
  );
  const characterPicture = characterTile
    ? await loadServedPicture(deps, characterTile)
    : null;
  if (characterPicture) {
    return characterPicture;
  }
  const orgPicture = await loadOrgIdentityPicture(deps);
  if (orgPicture) {
    return orgPicture;
  }
  return loadMiniMeMeetingBotPicture(deps);
}

/** Creates the bot with the picture that was loading meanwhile. */
export async function createBotWithPicture(
  picture: Promise<string | null>,
  bot: Omit<CreateRecallBotOpts, "picture_jpeg_b64">,
  createBot: (opts: CreateRecallBotOpts) => Promise<RecallBotResponse>,
): Promise<RecallBotResponse> {
  return createBot({ ...bot, picture_jpeg_b64: await picture });
}

/** JPEG uploaded for the org's Carmen identity (`visual_identity.avatarPath`). */
async function loadOrgIdentityPicture(
  deps: BotPictureDeps,
): Promise<string | null> {
  try {
    const agent = await loadCarmenAgent(deps.db, deps.tenantId, {
      activeOnly: false,
    });
    const { avatarPath } = readAgentIdentity(agent?.metadata);
    const safePath = tenantAgentAvatarJpegPath(deps.tenantId, avatarPath);
    if (!safePath) {
      if (avatarPath) {
        console.warn(
          "[dispatch-meeting-bot] rejected org identity avatar path",
          avatarPath,
        );
      }
      return null;
    }
    const { data, error } = await deps.db.storage
      .from(ENTITY_ATTACHMENTS)
      .download(safePath);
    if (error || !data) {
      throw new Error(error?.message ?? "download failed");
    }
    const bytes = new Uint8Array(await data.arrayBuffer());
    if (bytes.length > PICTURE_MAX_BYTES) {
      throw new Error(`too large for Recall (${bytes.length} bytes)`);
    }
    if (!isJpeg(bytes)) {
      throw new Error(
        "org identity image is not JPEG; Recall only accepts JPEG for the bot tile",
      );
    }
    return encodeBase64(bytes);
  } catch (err) {
    console.error(
      "[dispatch-meeting-bot] org identity picture unusable, trying Mini Me",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

/** The copywriter Mini Me of the sender's set, as the web app serves it. */
async function loadMiniMeMeetingBotPicture(
  deps: BotPictureDeps,
): Promise<string | null> {
  let gender: MiniMeGender;
  try {
    gender = await loadMiniMeGender(deps.db, deps.userId);
  } catch (err) {
    console.error(
      "[dispatch-meeting-bot] bot picture unusable, joining without it",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
  return loadServedPicture(deps, gender);
}
