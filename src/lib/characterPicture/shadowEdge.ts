import { neighbours, type Colour, type Pixels } from "./pixels";

/** A cast shadow is the background darkened by at most this much, with no tint of its own. */
const SHADOW_DEPTH = 170;
const SHADOW_TINT = 8;
/** A shadow fades slowly: its brightness changes by no more than this within SHADOW_REACH pixels. */
const SHADOW_RANGE = 8;
const SHADOW_REACH = 3;
/** Share of the cut's edge that may run through a fading shadow before the cut looks torn. */
const MAX_SHADOW_EDGE_SHARE = 0.15;

/** Whether much of the cut's edge runs through a soft shadow instead of along the subject. */
export function cutsThroughShadow(
  cleared: Uint8Array,
  pixels: Pixels,
  colour: Colour,
): boolean {
  let edge = 0;
  let shadow = 0;
  cleared.forEach((mark, index) => {
    if (mark || !neighbours(index, pixels).some((next) => cleared[next])) {
      return;
    }
    edge++;
    if (
      isShadow(pixels, index, colour) &&
      brightnessRange(pixels, index) <= SHADOW_RANGE
    ) {
      shadow++;
    }
  });
  return shadow > edge * MAX_SHADOW_EDGE_SHARE;
}

/** Whether a pixel is the background colour, only darker. */
function isShadow({ data }: Pixels, index: number, colour: Colour): boolean {
  const drops = colour.map(
    (value, channel) => value - data[index * 4 + channel],
  );
  const most = Math.max(...drops);
  return (
    most > 0 && most <= SHADOW_DEPTH && most - Math.min(...drops) <= SHADOW_TINT
  );
}

/** The brightness range within SHADOW_REACH pixels along a pixel's row and column. */
function brightnessRange(pixels: Pixels, index: number): number {
  const { data, width, height } = pixels;
  const x = index % width;
  const y = Math.floor(index / width);
  const values: Array<number> = [];
  for (let by = -SHADOW_REACH; by <= SHADOW_REACH; by++) {
    const beside = y * width + Math.min(width - 1, Math.max(0, x + by));
    const above = Math.min(height - 1, Math.max(0, y + by)) * width + x;
    values.push(
      ...[beside, above].map(
        (i) => (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3,
      ),
    );
  }
  return Math.max(...values) - Math.min(...values);
}
