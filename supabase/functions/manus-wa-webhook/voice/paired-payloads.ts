// Tracks URL-less Manus payloads that were positively matched to a Green API voice transcript.
// WeakSet keeps the classification request-local without mutating the payload persisted to the database.
export const pairedVoicePayloads = new WeakSet<object>();
