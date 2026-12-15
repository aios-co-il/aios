import { assertEquals } from "jsr:@std/assert@1";
import { extensionOf, servedType } from "./media-type.ts";

Deno.test("servedType keeps media types and downgrades the rest", () => {
  assertEquals(servedType("video/mp4"), "video/mp4");
  assertEquals(servedType("image/jpg"), "image/jpeg");
  assertEquals(servedType("text/html"), "application/octet-stream");
  assertEquals(servedType("image/svg+xml"), "application/octet-stream");
});

Deno.test("extensionOf names kept types and falls back to bin", () => {
  assertEquals(extensionOf("audio/ogg"), "ogg");
  assertEquals(extensionOf("application/octet-stream"), "bin");
});
