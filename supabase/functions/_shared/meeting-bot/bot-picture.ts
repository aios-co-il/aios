/**
 * The meeting bot's video tile (AIO-668): the copywriter Mini Me of the user who sends the bot,
 * or a character pack's own tile (לילו, זומי) when the sender's character draws with it.
 * The site's build derives it from that skin's render (`vite-plugins/meetingBotPicture.ts`) and
 * serves it at `meetingBotPicturePath`; dispatch-meeting-bot reads it from there. Pure, so the
 * build step and the edge function share the skin and the address.
 */
import type { MiniMeGender } from "../carmen/minime-gender.ts";
import type { CARMEN_ROLES } from "../carmen/skin-roles.ts";

/** The skin every meeting bot wears, whatever skin or style the sender uses in the app. */
export const MEETING_BOT_SKIN: (typeof CARMEN_ROLES)[number]["slug"] =
  "copywriter";

/** Recall's `automatic_video_output`: a 16:9 JPEG, 1280x720 recommended. */
export const MEETING_BOT_PICTURE_SIZE = { width: 1280, height: 720 };

/** The character pack whose own tile the bot may wear instead of a Mini Me set. */
export const LILO_MEETING_BOT_TILE = "lilo" as const;

/** זומי's own tile. */
export const ZUMI_MEETING_BOT_TILE = "zumi" as const;

/** The character packs with a tile of their own, each from its pack's meeting picture. */
export const CHARACTER_MEETING_BOT_TILES = [
  LILO_MEETING_BOT_TILE,
  ZUMI_MEETING_BOT_TILE,
] as const;

export type CharacterMeetingBotTile =
  (typeof CHARACTER_MEETING_BOT_TILES)[number];

/** A tile the build derives: one per Mini Me set, and one per character pack. */
export type MeetingBotTile = MiniMeGender | CharacterMeetingBotTile;

/** Whether a tile is a character pack's own. */
export function isCharacterTile(
  tile: string | null | undefined,
): tile is CharacterMeetingBotTile {
  return CHARACTER_MEETING_BOT_TILES.some((own) => own === tile);
}

/** Where the web app serves the derived picture of one tile. */
export function meetingBotPicturePath(tile: MeetingBotTile): string {
  return isCharacterTile(tile)
    ? `/meeting-bot/${tile}.jpg`
    : `/meeting-bot/${MEETING_BOT_SKIN}-${tile}.jpg`;
}
