import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  ctaFontPx,
  ctaLines,
  endCardBackground,
  endCardSeconds,
  endCardTextFilters,
} from "./end-card.ts";
import { ffmpeg } from "./ffmpeg-run.ts";
import { FONT } from "./overlay.ts";
import type { FilmBrand, Timeline } from "./types.ts";

const RLM = "‏";

/**
 * The closing card as a segment: the brand colour, the logo, the call to action wrapped into at
 * most three centred lines (drawtext shapes the Hebrew right to left) and the website, in silence.
 */
export async function endCardSegment(
  timeline: Timeline,
  brand: Partial<FilmBrand>,
  index: number,
  dir: string,
) {
  const { width, height } = timeline;
  const lines = ctaLines(brand.ctaText);
  const lineFiles: Array<string> = [];
  for (const [line, text] of lines.entries()) {
    const file = join(dir, `cta-${line}.txt`);
    // A right-to-left mark first: a line that opens with a number ("1000 הנרשמים") still
    // reads right to left.
    await writeFile(file, `${RLM}${text}`);
    lineFiles.push(file);
  }
  let urlFile: string | null = null;
  if (brand.ctaUrl) {
    urlFile = join(dir, "cta-url.txt");
    await writeFile(urlFile, String(brand.ctaUrl).slice(0, 120));
  }
  // ffmpeg cannot draw an SVG logo: the card then shows the call to action alone.
  const logo =
    brand.logoPath && !/\.svg$/i.test(brand.logoPath) ? brand.logoPath : null;
  const text = endCardTextFilters({
    lineFiles,
    urlFile,
    fontPx: ctaFontPx(lines, { width, height }),
    width,
    height,
    accent: brand.primaryColor,
    fontFile: FONT(),
    centreShare: logo ? 0.62 : 0.5,
  });
  const duration = endCardSeconds(lines).toFixed(3);
  const background = `color=c=${endCardBackground(brand)}:s=${width}x${height}:r=${timeline.fps}:d=${duration}`;
  const graph = logo
    ? `[1:v]scale=${Math.round(width * 0.58)}:${Math.round(height * 0.24)}:force_original_aspect_ratio=decrease[logo];[0:v][logo]overlay=x=(W-w)/2:y=H*0.34-h/2${text.length ? `,${text.join(",")}` : ""},fade=t=in:st=0:d=0.4[v]`
    : `[0:v]${text.length ? `${text.join(",")},` : ""}fade=t=in:st=0:d=0.4[v]`;
  const output = join(dir, `seg-${index}.mp4`);
  await ffmpeg([
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "lavfi",
    "-i",
    background,
    ...(logo ? ["-i", logo] : []),
    "-f",
    "lavfi",
    "-i",
    "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-filter_complex",
    graph,
    "-map",
    "[v]",
    "-map",
    `${logo ? 2 : 1}:a`,
    "-t",
    duration,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(timeline.fps),
    "-c:a",
    "aac",
    "-ar",
    "48000",
    "-ac",
    "2",
    output,
  ]);
  return output;
}
