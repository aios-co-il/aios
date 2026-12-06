/**
 * The values a text-like field accepts. Content never holds raw HTML, a script address or a
 * file from another origin, so nothing an editor or a model saves can inject markup or load a
 * third party's file (docs/site-cms-plan.md §3.2, "Allowed values only").
 */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const HTTPS_ADDRESS = /^https:\/\/[^\s\\]+$/;
// One leading slash only: `//host` is an address on another origin.
const SITE_PATH = /^\/(?!\/)[^\s\\]*$/;
const PAGE_ANCHOR = /^#[A-Za-z0-9_-]+$/;

// A file the site app ships in its `public/` folder.
const SHIPPED_FILE = /^\/(landing|academy)\/[A-Za-z0-9._-]+$/;
// An object in the `site-media` bucket, named by its path there; the site turns it into the
// bucket's address, so content holds no environment's URL.
const UPLOADED_FILE = /^media:[A-Za-z0-9_-][A-Za-z0-9._/-]*$/;

const EXTENSIONS = {
  image: ["png", "jpg", "jpeg", "webp", "avif", "gif"],
  video: ["mp4", "webm"],
};

/** Whether `value` is a lowercase id. */
export function isSlug(value: string): boolean {
  return SLUG.test(value);
}

/** Whether `value` is a `#RRGGBB` color. */
export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

/** Whether `value` is an https address, a path on the site or an anchor on the page. */
export function isHref(value: string): boolean {
  return (
    HTTPS_ADDRESS.test(value) ||
    SITE_PATH.test(value) ||
    PAGE_ANCHOR.test(value)
  );
}

/** Whether `value` names an image or video the site may show. */
export function isMediaFile(
  value: string,
  accepts: "image" | "video",
): boolean {
  const named = SHIPPED_FILE.test(value) || UPLOADED_FILE.test(value);
  const extension = value.split(".").pop()?.toLowerCase() ?? "";

  return (
    named && !value.includes("..") && EXTENSIONS[accepts].includes(extension)
  );
}
