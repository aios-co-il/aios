import { assertEquals } from "jsr:@std/assert@1";
import { isOfKind, storedKind } from "./stored-kinds.ts";

Deno.test("each kind is known by how its bytes begin", () => {
  const starts = [
    ["a.pdf", "%PDF-1.4"],
    ["a.png", "\x89PNG\r\n\x1a\n"],
    ["a.jpeg", "\xff\xd8\xff\xe0"],
    ["a.gif", "GIF89a"],
    ["a.webp", "RIFF\x10\x00\x00\x00WEBPVP8 "],
    ["a.tif", "II*\x00"],
    ["a.tiff", "MM\x00*"],
    ["a.bmp", "BM\x36"],
  ];

  for (const [filename, start] of starts) {
    const kind = storedKind({ filename, mimeType: "application/octet-stream" });
    const bytes = Uint8Array.from(start, (character) =>
      character.charCodeAt(0),
    );

    assertEquals(kind !== null && isOfKind(bytes, kind), true, filename);
    assertEquals(
      kind !== null && isOfKind(new TextEncoder().encode("RIFFnope"), kind),
      false,
      filename,
    );
  }
});
