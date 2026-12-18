import { z } from "zod";

const text = z.string().optional().catch(undefined);

const actionDetails = z
  .object({
    tool_name: text,
    tool_input: z.unknown(),
    message: text,
    error: text,
  })
  .catch({});

/** Run details keep tool_input opaque because it is shown only as serialized diagnostics. */
export function readActionDetails(value: unknown) {
  return actionDetails.parse(value);
}
