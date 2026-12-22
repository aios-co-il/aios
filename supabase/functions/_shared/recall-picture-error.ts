import { RecallApiError, isRecallCreditHttp } from "./recall.ts";

/** True when Recall rejected `automatic_video_output` / the bot JPEG tile. */
export function isRecallPictureError(err: unknown): boolean {
  if (!(err instanceof RecallApiError)) {
    return false;
  }
  if (isRecallCreditHttp(err.status, err.body)) {
    return false;
  }
  const body = err.body.toLowerCase();
  if (err.status !== 400 && err.status !== 422) {
    return false;
  }
  if (/"meeting_url"\s*:/.test(body) || /"bot_name"\s*:/.test(body)) {
    return false;
  }
  if (
    /automatic_video|b64_data|video_output|picture_jpeg|invalid.*jpeg/.test(
      body,
    )
  ) {
    return true;
  }
  if (
    /"(?:automatic_video_output|b64_data|picture_jpeg|video_output|avatar_path|avatar)"\s*:/.test(
      body,
    )
  ) {
    return true;
  }
  return /(?:^|[^a-z])jpeg/.test(body);
}
