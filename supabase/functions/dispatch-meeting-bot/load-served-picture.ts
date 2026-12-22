/** Fetches a meeting-bot tile the web app serves (`meetingBotPicturePath`), for Recall. */
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { absolutePortraitUrl } from "../_shared/carmen/skin-gallery.ts";
import {
  type MeetingBotTile,
  meetingBotPicturePath,
} from "../_shared/meeting-bot/bot-picture.ts";
import { isJpeg, readPictureBytes } from "./read-picture-bytes.ts";

/** The web app is asked once; a slow answer must not hold the bot back. */
const PICTURE_TIMEOUT_MS = 3000;

/** Where the tile is fetched from, and how. */
export interface ServedPictureDeps {
  /** The web app's address as this environment configures it (`APP_URL`), never the request's. */
  appUrl: string | null | undefined;
  fetch: typeof fetch;
}

/** The full address of one tile's picture on the configured web app, or null without one. */
export function meetingBotPictureUrl(
  appUrl: string | null | undefined,
  tile: MeetingBotTile,
): string | null {
  if (!appUrl || !URL.canParse(appUrl)) {
    return null;
  }
  const { protocol, origin } = new URL(appUrl);
  if (protocol !== "https:" && protocol !== "http:") {
    return null;
  }
  return absolutePortraitUrl(meetingBotPicturePath(tile), origin);
}

/** One tile the web app serves, as Recall takes it, or null (logged) when it cannot be fetched. */
export async function loadServedPicture(
  deps: ServedPictureDeps,
  tile: MeetingBotTile,
): Promise<string | null> {
  let url: string | null = null;

  try {
    url = meetingBotPictureUrl(deps.appUrl, tile);
    if (!url) {
      throw new Error("APP_URL is not set to a web address");
    }
    // The address is ours; a redirect would let the answering host pick another one.
    const res = await deps.fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(PICTURE_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`HTTP ${res.status}`);
    }
    const bytes = await readPictureBytes(res);
    if (!isJpeg(bytes)) {
      throw new Error("not a JPEG");
    }
    return encodeBase64(bytes);
  } catch (err) {
    console.error(
      "[dispatch-meeting-bot] bot picture unusable, joining without it",
      url,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
