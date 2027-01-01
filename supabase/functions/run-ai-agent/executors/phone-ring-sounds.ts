/** The app's ring sounds (ReminderSound.kt), by key; the same numbers and names its settings show. */
export const PHONE_RING_SOUNDS = {
  irish_whistle: "חליל אירי",
  low_whistle: "חליל אירי נמוך",
  irish_dance: "ריקוד אירי",
  harp: "נבל",
  marimba: "מרימבה",
  phone: "צלצול הטלפון",
} as const;

export type PhoneRingSound = keyof typeof PHONE_RING_SOUNDS;

export const PHONE_RING_SOUND_KEYS = Object.keys(
  PHONE_RING_SOUNDS,
) as Array<PhoneRingSound>;

/** The sound's name for the answer; a ring without one plays what the person picked in the app. */
export function soundName(sound: string | null | undefined): string {
  return sound && sound in PHONE_RING_SOUNDS
    ? PHONE_RING_SOUNDS[sound as PhoneRingSound]
    : "הצליל שנבחר באפליקציה";
}
