/**
 * What Carmen learns from looking at a client's website: how it writes, which colors and fonts it
 * uses and which pictures it shows. Plain TypeScript over the page's HTML; no network here.
 */

import { siteCopy } from "./site-copy.ts";
import { absolute, attr, textOf, unique, withoutNoise } from "./site-html.ts";
import { siteImages } from "./site-images.ts";
import { colorsFrom, fontsFrom } from "./site-style.ts";

export interface SiteImage {
  url: string;
  alt: string;
  role: "logo" | "og" | "image";
}

export interface SiteReport {
  url: string;
  title: string;
  description: string;
  lang: string;
  colors: Array<string>;
  fonts: Array<string>;
  headings: Array<string>;
  copy: Array<string>;
  buttons: Array<string>;
  images: Array<SiteImage>;
  logo: string | null;
  social: Array<string>;
  stylesheets: Array<string>;
}

/** Links to the site's social profiles. */
const SOCIAL =
  /^https?:\/\/(www\.)?(facebook|instagram|linkedin|tiktok|youtube|twitter|x)\.com\//i;

/** Reads the page's title, language, colours, fonts, copy, pictures, logo and links. */
export function siteReport(html: string, pageUrl: string): SiteReport {
  const page = withoutNoise(html);
  const head = html.match(/<head[\s\S]*?<\/head>/i)?.[0] ?? html;
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  /** The content of the head's meta tag with this name or property. */
  function meta(key: string) {
    for (const tag of metas) {
      const name = (attr(tag, "name") || attr(tag, "property")).toLowerCase();
      if (name === key) {
        return attr(tag, "content");
      }
    }
    return "";
  }
  const title =
    textOf(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") ||
    meta("og:title");
  const description = meta("description") || meta("og:description");
  const lang = attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang");

  const styleText = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)]
    .map((m) => m[1])
    .join("\n");
  const inline = [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)]
    .map((m) => m[1])
    .join("\n");
  const cssBlob = `${styleText}\n${inline}\n${meta("theme-color")}`;
  const markup = html;
  const colors = colorsFrom(cssBlob);
  const fonts = fontsFrom(`${cssBlob}\n${markup}`);

  const { headings, copy, buttons } = siteCopy(page);

  const { images, logo } = siteImages(page, head, pageUrl, meta("og:image"));

  const stylesheets = unique(
    [...head.matchAll(/<link\b[^>]*>/gi)]
      .filter((m) => /stylesheet/i.test(attr(m[0], "rel")))
      .map((m) => absolute(attr(m[0], "href"), pageUrl))
      .filter((u): u is string => !!u),
  ).slice(0, 3);

  const social = unique(
    [...page.matchAll(/<a\b[^>]*>/gi)]
      .map((m) => absolute(attr(m[0], "href"), pageUrl))
      .filter((u): u is string => !!u && SOCIAL.test(u)),
  ).slice(0, 5);

  return {
    url: pageUrl,
    title,
    description,
    lang,
    colors,
    fonts,
    headings,
    copy,
    buttons,
    images: images.slice(0, 12),
    logo,
    social,
    stylesheets,
  };
}

/** The report as a few lines Carmen and the user can both read. */
export function describeSite(report: SiteReport): string {
  const lines = [
    `אתר: ${report.title || report.url}`,
    report.description && `תיאור: ${report.description}`,
    report.colors.length > 0 && `צבעי מותג: ${report.colors.join(", ")}`,
    report.fonts.length > 0 && `גופנים: ${report.fonts.join(", ")}`,
    report.headings.length > 0 && `כותרות: ${report.headings.join(" | ")}`,
    report.buttons.length > 0 && `כפתורי פעולה: ${report.buttons.join(" | ")}`,
    report.copy.length > 0 && `דוגמאות קופי: ${report.copy.join(" || ")}`,
    report.logo && `לוגו: ${report.logo}`,
    report.images.length > 0 && `${report.images.length} תמונות נמצאו באתר`,
  ];
  return lines.filter(Boolean).join("\n");
}

/** Merges the colors and fonts of the page's stylesheets into its report. */
export function withStylesheets(
  report: SiteReport,
  css: Array<string>,
): SiteReport {
  if (css.length === 0) {
    return report;
  }
  const blob = css.join("\n");
  return {
    ...report,
    colors: unique([...report.colors, ...colorsFrom(blob)]).slice(0, 6),
    fonts: unique([...report.fonts, ...fontsFrom(blob)]).slice(0, 4),
  };
}
