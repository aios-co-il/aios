/** A channel's picture from the image engines its org is connected to. */
import { tenantImageKeys } from "../_shared/creative/tenant-image-keys.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { imageProvidersFor } from "../_shared/workshop/capabilities.ts";
import {
  generateStill,
  type MadeImage,
} from "../_shared/workshop/image-providers.ts";

/**
 * The picture, or null when the org has no image engine connected. An engine that fails hands
 * over to the next one. When all fail, their answers are only the error's cause, since its
 * message reaches the caller. `tenantId` is one the caller belongs to.
 */
export async function makeChannelPicture(
  sb: DbClient,
  tenantId: string,
  prompt: string,
): Promise<MadeImage | null> {
  const { connected, keys } = await tenantImageKeys(sb, tenantId);
  if (imageProvidersFor(connected).length === 0) {
    return null;
  }
  try {
    return await generateStill(
      keys,
      `A clean, modern square avatar/icon for a chat channel that works well as a small icon, on a solid white background. ${prompt}`,
      "1:1",
    );
  } catch (error) {
    throw new Error("יצירת התמונה נכשלה", { cause: error });
  }
}
