import {
  jerusalemLocalTimeToUtc,
  NOTIFICATION_WINDOW_START,
} from "../_shared/shabbat/quiet-window.ts";

/** Notify at 08:30 Israel on the follow-up date. */
export function clientFollowUpNotifyAt(
  followUpDate: string | null,
): Date | null {
  if (!followUpDate) {
    return null;
  }
  return jerusalemLocalTimeToUtc(
    followUpDate,
    NOTIFICATION_WINDOW_START.hour,
    NOTIFICATION_WINDOW_START.minute,
  );
}

export function isFollowUpDue(
  followUpDate: string | null,
  now = new Date(),
): boolean {
  const notifyAt = clientFollowUpNotifyAt(followUpDate);
  return notifyAt !== null && notifyAt.getTime() <= now.getTime();
}
