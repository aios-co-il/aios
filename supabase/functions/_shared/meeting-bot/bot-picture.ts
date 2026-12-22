/**
 * The meeting bot's video tile (AIO-668): the copywriter Mini Me of the user who sends the bot,
 * or לילו's own tile when the sender's character is לילו.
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

/** A tile the build derives: one per Mini Me set, and לילו's. */
export type MeetingBotTile = MiniMeGender | typeof LILO_MEETING_BOT_TILE;

/** Where the web app serves the derived picture of one tile. */
export function meetingBotPicturePath(tile: MeetingBotTile): string {
  return tile === LILO_MEETING_BOT_TILE
    ? `/meeting-bot/${LILO_MEETING_BOT_TILE}.jpg`
    : `/meeting-bot/${MEETING_BOT_SKIN}-${tile}.jpg`;
}
