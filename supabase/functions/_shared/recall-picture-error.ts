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
  return (
    (err.status === 400 || err.status === 422) &&
    /automatic_video|b64_data|video_output|(?:^|[^a-z])jpeg|picture_jpeg|invalid.*jpeg/.test(
      body,
    )
  );
}
