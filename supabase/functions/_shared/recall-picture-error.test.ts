import { assertStrictEquals } from "jsr:@std/assert@1";
import { RecallApiError } from "./recall.ts";
import { isRecallPictureError } from "./recall-picture-error.ts";

Deno.test(
  "Recall picture rejections are detected for a retry without the tile",
  () => {
    assertStrictEquals(
      isRecallPictureError(
        new RecallApiError(
          400,
          '{"automatic_video_output":["invalid jpeg"]}',
          "x",
        ),
      ),
      true,
    );
    assertStrictEquals(
      isRecallPictureError(
        new RecallApiError(402, "insufficient credit", "credit"),
      ),
      false,
    );
    assertStrictEquals(
      isRecallPictureError(
        new RecallApiError(
          400,
          '{"meeting_url":"https://cdn.example.test/path/image.png"}',
          "x",
        ),
      ),
      false,
    );
    assertStrictEquals(
      isRecallPictureError(
        new RecallApiError(
          422,
          '{"avatar_path":["must be a valid path"]}',
          "x",
        ),
      ),
      true,
    );
    assertStrictEquals(
      isRecallPictureError(
        new RecallApiError(
          400,
          '{"bot_name":["must be at most 100 characters; got invalid jpeg in name"]}',
          "x",
        ),
      ),
      false,
    );
  },
);
