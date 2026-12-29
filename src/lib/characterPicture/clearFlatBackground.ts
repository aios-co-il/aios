import { distance, neighbours, type Colour, type Pixels } from "./pixels";
import { cutsThroughShadow } from "./shadowEdge";

/**
 * What became of the background: `cleared` now, `transparent` already, or `kept`: it is not
 * one flat colour (a photo), or the subject casts a soft shadow on it, and guessing would
 * tear the subject.
 */
export type BackgroundResult = "cleared" | "transparent" | "kept";

/** How far a channel may be from the background colour; tight, so a white character on white keeps its body. */
const TOLERANCE = 10;
/** Share of the picture's border that must be the one colour. */
const FLAT_BORDER_SHARE = 0.9;
/** Share of the border that must be see-through for a picture that is already cut out. */
const CLEAR_BORDER_SHARE = 0.5;
/** Clearing more than this means the colour ran into the subject. */
const MAX_CLEARED_SHARE = 0.97;
/** The colour distance at which an edge pixel is all subject. */
const EDGE_SOFTNESS = 48;

/**
 * Makes a flat background see-through, in place: everything of the border's colour that is
 * connected to the border. The same colour inside the subject (eyes, teeth) stays.
 */
export function clearFlatBackground(pixels: Pixels): BackgroundResult {
  const border = borderIndexes(pixels);
  const seeThrough = border.filter((i) => pixels.data[i * 4 + 3] < 128);
  if (seeThrough.length >= border.length * CLEAR_BORDER_SHARE) {
    return "transparent";
  }
  const colour = medianColour(pixels, border);
  const flat = border.filter((i) => distance(pixels, i, colour) <= TOLERANCE);
  if (flat.length < border.length * FLAT_BORDER_SHARE) {
    return "kept";
  }
  const { cleared, count } = floodFrom(flat, pixels, colour);
  if (
    count > pixels.width * pixels.height * MAX_CLEARED_SHARE ||
    cutsThroughShadow(cleared, pixels, colour)
  ) {
    return "kept";
  }
  applyCut(pixels, cleared, colour);
  return "cleared";
}

function borderIndexes({ width, height }: Pixels): Array<number> {
  const indexes: Array<number> = [];
  for (let x = 0; x < width; x++) {
    indexes.push(x, (height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    indexes.push(y * width, y * width + width - 1);
  }
  return indexes;
}

function medianColour({ data }: Pixels, indexes: Array<number>): Colour {
  function median(channel: number) {
    const values = indexes.map((i) => data[i * 4 + channel]);
    return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  }
  return [median(0), median(1), median(2)];
}

/** Marks the background-coloured pixels reachable from the seeds. */
function floodFrom(seeds: Array<number>, pixels: Pixels, colour: Colour) {
  const cleared = new Uint8Array(pixels.width * pixels.height);
  const stack = [...seeds];
  seeds.forEach((index) => (cleared[index] = 1));
  let count = seeds.length;
  for (let index = stack.pop(); index !== undefined; index = stack.pop()) {
    for (const next of neighbours(index, pixels)) {
      if (!cleared[next] && distance(pixels, next, colour) <= TOLERANCE) {
        cleared[next] = 1;
        count++;
        stack.push(next);
      }
    }
  }
  return { cleared, count };
}

/** Clears the marked pixels and softens the subject's outline, taking the background's tint out of it. */
function applyCut(pixels: Pixels, cleared: Uint8Array, colour: Colour) {
  const { data } = pixels;
  for (let index = 0; index < cleared.length; index++) {
    const at = index * 4;
    if (cleared[index]) {
      data[at + 3] = 0;
      continue;
    }
    if (!neighbours(index, pixels).some((next) => cleared[next])) {
      continue;
    }
    const share = Math.min(1, distance(pixels, index, colour) / EDGE_SOFTNESS);
    colour.forEach((background, channel) => {
      const mixed = data[at + channel];
      data[at + channel] = (mixed - background * (1 - share)) / share;
    });
    data[at + 3] *= share;
  }
}
