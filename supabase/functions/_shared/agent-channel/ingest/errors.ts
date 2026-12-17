/** Caller supplied ids that cannot be resolved to a Carmen conversation. */
export class ChannelReplyValidationError extends Error {
  readonly httpStatus: number;

  constructor(message: string, httpStatus = 400) {
    super(message);
    this.name = "ChannelReplyValidationError";
    this.httpStatus = httpStatus;
  }
}
