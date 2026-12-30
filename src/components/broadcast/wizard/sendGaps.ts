import type { Broadcast } from "@/hooks/useBroadcasts";

/** A mailing's random wait between two WhatsApp messages, in seconds. */
export type SendGap = Pick<
  Broadcast,
  "throttle_min_seconds" | "throttle_max_seconds"
>;

/** The waits the wizard offers. */
export const SEND_GAPS: Array<SendGap> = [
  { throttle_min_seconds: 12, throttle_max_seconds: 20 },
  { throttle_min_seconds: 20, throttle_max_seconds: 40 },
  { throttle_min_seconds: 40, throttle_max_seconds: 80 },
];

/** The wait of a mailing whose creator did not pick another. */
export const DEFAULT_SEND_GAP = SEND_GAPS[0];
