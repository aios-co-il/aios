import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { matchesType } from "./media.ts";

/** The given bytes. */
function bytes(...values: Array<number>): Uint8Array {
  return new Uint8Array(values);
}

/** The bytes of an ASCII text. */
function ascii(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("matchesType", () => {
  it("knows each allowed type by its first bytes", () => {
    assertEquals(matchesType(bytes(255, 216, 255, 224), "image/jpeg"), true);
    assertEquals(
      matchesType(bytes(137, 80, 78, 71, 13, 10, 26, 10), "image/png"),
      true,
    );
    assertEquals(matchesType(ascii("GIF89a"), "image/gif"), true);
    assertEquals(matchesType(ascii("RIFF0000WEBPVP8 "), "image/webp"), true);
    assertEquals(matchesType(ascii("0000ftypavif"), "image/avif"), true);
    assertEquals(matchesType(ascii("0000ftypisom"), "video/mp4"), true);
  });

  it("refuses a file whose bytes are another type, or an unlisted type", () => {
    assertEquals(matchesType(ascii("<svg onload=x>"), "image/png"), false);
    assertEquals(matchesType(ascii("<svg>"), "image/svg+xml"), false);
  });
});
