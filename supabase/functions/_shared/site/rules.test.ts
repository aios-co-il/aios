import { assertEquals } from "jsr:@std/assert@1";
import { isHexColor, isHref, isMediaFile, isSlug } from "./rules.ts";

Deno.test("a link is https, a path on the site or an anchor", () => {
  assertEquals(isHref("https://wa.me/972500000000"), true);
  assertEquals(isHref("/academy"), true);
  assertEquals(isHref("/#faq"), true);
  assertEquals(isHref("#system"), true);
});

Deno.test(
  "a link that runs script or leaves the site by another scheme is refused",
  () => {
    assertEquals(isHref("javascript:alert(1)"), false);
    assertEquals(isHref("http://example.com"), false);
    assertEquals(isHref("//example.com/page"), false);
    assertEquals(isHref("data:text/html,<script>"), false);
    assertEquals(isHref("/path with space"), false);
    assertEquals(isHref(""), false);
  },
);

Deno.test(
  "media is a shipped file or a bucket object of the right kind",
  () => {
    assertEquals(isMediaFile("/landing/founder.jpg", "image"), true);
    assertEquals(isMediaFile("/academy/follow-up.mp4", "video"), true);
    assertEquals(isMediaFile("media:posts/cover-1.webp", "image"), true);
  },
);

Deno.test("media from another origin, folder or kind is refused", () => {
  assertEquals(isMediaFile("https://example.com/a.jpg", "image"), false);
  assertEquals(isMediaFile("/brand/logo.png", "image"), false);
  assertEquals(isMediaFile("/landing/../secret.png", "image"), false);
  assertEquals(isMediaFile("media:../other/a.png", "image"), false);
  assertEquals(isMediaFile("/landing/founder.jpg", "video"), false);
  assertEquals(isMediaFile("/landing/logo.svg", "image"), false);
});

Deno.test("a slug is lowercase words joined by dashes", () => {
  assertEquals(isSlug("follow-up"), true);
  assertEquals(isSlug("Follow Up"), false);
  assertEquals(isSlug("-up"), false);
});

Deno.test("a color is six hex digits after a hash", () => {
  assertEquals(isHexColor("#40CE80"), true);
  assertEquals(isHexColor("#4c8"), false);
  assertEquals(isHexColor("red; background: url(x)"), false);
});
