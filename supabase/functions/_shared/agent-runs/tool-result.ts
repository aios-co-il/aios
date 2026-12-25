import type { Tables } from "../database.types.ts";

/** Match the existing JSON write representation of every SDK response format. */
export function toolResultForStorage(
  data:
    | Tables<"agent_approval_queue">["execution_result"]
    | Blob
    | FormData
    | Response,
) {
  // The SDK's binary, multipart and streaming results previously serialized as {}.
  if (
    data instanceof Blob ||
    data instanceof FormData ||
    data instanceof Response
  ) {
    return {};
  }

  return data;
}
