/** Shown when a conversation or session is missing or not visible to the caller. */
export const CHANNEL_REPLY_NOT_FOUND_MESSAGE =
  "Conversation or session not found.";

/** Validation failure before writing a Command Center callback message. */
export class ChannelReplyValidationError extends Error {
  readonly httpStatus: number;

  constructor(message: string, httpStatus = 400) {
    super(message);
    this.name = "ChannelReplyValidationError";
    this.httpStatus = httpStatus;
  }
}

/** 404 with a neutral message that does not reveal ids or tenancy. */
export function channelReplyNotFound(): ChannelReplyValidationError {
  return new ChannelReplyValidationError(CHANNEL_REPLY_NOT_FOUND_MESSAGE, 404);
}
