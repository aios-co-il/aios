export const MESSAGE_EVENT_TYPES = [
  "message",
  "progress",
  "approval_request",
  "system",
] as const;

export type MessageEventType = (typeof MESSAGE_EVENT_TYPES)[number];
