import { absolute, attr } from "./site-html.ts";
import type { SiteImage } from "./site-report.ts";

/** Image links that are trackers, sprites, badges or icons. */
const BAD_IMAGE =
  /(pixel|tracking|spacer|sprite|1x1|blank\.|facebook\.com\/tr|analytics|badge|icon-)/i;

/** Picture files a creative can use. */
const IMAGE_EXT = /\.(jpe?g|png|webp|gif)(\?|#|$)/i;

/** Files that are not usable pictures. */
const OTHER_EXT = /\.(svg|ico|avif|bmp|tiff?|mp4|webm|pdf)(\?|#|$)/i;

/**
 * The page's pictures (its share image, then its <img> tags, without trackers, icons and tiny
 * images) and its logo (an <img> named logo, else the apple-touch-icon).
 */
export function siteImages(
  page: string,
  head: string,
  pageUrl: string,
  ogImage: string,
) {
  const images: Array<SiteImage> = [];
  const seen = new Set<string>();
  /** Adds a usable picture once, as an absolute link. */
  function push(raw: string, alt: string, role: SiteImage["role"]) {
    const url = absolute(raw, pageUrl);
    if (!url || seen.has(url) || BAD_IMAGE.test(url) || OTHER_EXT.test(url)) {
      return;
    }
    if (
      role !== "og" &&
      role !== "logo" &&
      !IMAGE_EXT.test(url) &&
      /\.[a-z0-9]{2,4}(\?|$)/i.test(new URL(url).pathname)
    ) {
      return;
    }
    seen.add(url);
    images.push({ url, alt: alt.slice(0, 120), role });
  }

  let logo: string | null = null;
  if (ogImage) {
    push(ogImage, "תמונת שיתוף של האתר", "og");
  }
  for (const m of page.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src =
      attr(tag, "src") ||
      attr(tag, "data-src") ||
      attr(tag, "data-lazy-src") ||
      attr(tag, "data-original");
    if (!src) {
      continue;
    }
    const width = Number(attr(tag, "width"));
    const height = Number(attr(tag, "height"));
    if ((width && width < 60) || (height && height < 60)) {
      continue;
    }
    const alt = attr(tag, "alt");
    const isLogo = /logo/i.test(`${src} ${alt} ${attr(tag, "class")}`);
    if (isLogo) {
      const url = absolute(src, pageUrl);
      if (url && !logo) {
        logo = url;
      }
      continue;
    }
    push(src, alt, "image");
  }
  if (!logo) {
    for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
      if (/apple-touch-icon/i.test(attr(m[0], "rel"))) {
        logo = absolute(attr(m[0], "href"), pageUrl);
        if (logo) {
          break;
        }
      }
    }
  }
  return { images, logo };
}
