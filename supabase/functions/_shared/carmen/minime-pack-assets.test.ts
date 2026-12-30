import { assert } from "jsr:@std/assert@1";

const ROOT = new URL("../../../../", import.meta.url);
const PACKS = new URL("public/brand/minime-packs/", ROOT);
const ANDROID = new URL("mobile/carmen-android/app/src/", ROOT);
/** Zumi in the Android app: her picture, and the one on the sign-in screen of her own app. */
const ANDROID_ZUMI = [
  new URL("main/res/drawable-nodpi/carmen_zumi.webp", ANDROID),
  new URL("zumi/res/drawable-nodpi/sign_in_character.webp", ANDROID),
];

Deno.test(
  "every character picture is cut out, with no background",
  async () => {
    const pictures = [...ANDROID_ZUMI];
    for await (const pack of Deno.readDir(PACKS)) {
      for await (const file of Deno.readDir(new URL(`${pack.name}/`, PACKS))) {
        if (file.name.endsWith(".webp")) {
          pictures.push(new URL(`${pack.name}/${file.name}`, PACKS));
        }
      }
    }
    assert(pictures.length > 2);
    for (const picture of pictures) {
      assert(
        hasAlpha(await Deno.readFile(picture)),
        `${picture.pathname} has no transparency`,
      );
    }
  },
);

/** Whether a WebP file declares transparency: the alpha bit of its extended or lossless header. */
function hasAlpha(bytes: Uint8Array): boolean {
  const format = new TextDecoder().decode(bytes.slice(12, 16));
  return format === "VP8X"
    ? (bytes[20] & 0x10) !== 0
    : format === "VP8L" && (bytes[24] & 0x10) !== 0;
}
