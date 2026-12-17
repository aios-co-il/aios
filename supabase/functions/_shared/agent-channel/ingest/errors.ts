/** Validation failure before writing a Command Center callback message. */
export class ChannelReplyValidationError extends Error {
  readonly httpStatus: number;

  constructor(message: string, httpStatus = 400) {
    super(message);
    this.name = "ChannelReplyValidationError";
    this.httpStatus = httpStatus;
  }
}
