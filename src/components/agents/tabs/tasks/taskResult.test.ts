import { describe, expect, it } from "vitest";
import { readTaskResult } from "./taskResult";

describe("taskResult.test.ts", () => {
  it("reads valid task fields independently of malformed siblings", () => {
    expect(
      readTaskResult({
        output: "done",
        error: { message: "bad" },
        tool_log: [
          {
            tool: "generate_ad_image",
            result: { image_url: "https://example.com/image", success: true },
          },
        ],
      }),
    ).toMatchObject({
      output: "done",
      error: undefined,
      tool_log: [
        {
          tool: "generate_ad_image",
          result: { image_url: "https://example.com/image" },
        },
      ],
    });
  });
});
