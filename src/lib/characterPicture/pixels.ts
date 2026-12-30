/** Raw RGBA pixels, as a canvas gives them. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type Colour = [number, number, number];

/** The largest channel difference between a pixel and the colour. */
export function distance(
  { data }: Pixels,
  index: number,
  colour: Colour,
): number {
  const at = index * 4;
  return Math.max(
    Math.abs(data[at] - colour[0]),
    Math.abs(data[at + 1] - colour[1]),
    Math.abs(data[at + 2] - colour[2]),
  );
}

/** The pixels above, below and beside one, inside the picture. */
export function neighbours(
  index: number,
  { width, height }: Pixels,
): Array<number> {
  const x = index % width;
  const found: Array<number> = [];
  if (x > 0) {
    found.push(index - 1);
  }
  if (x < width - 1) {
    found.push(index + 1);
  }
  if (index >= width) {
    found.push(index - width);
  }
  if (index < width * (height - 1)) {
    found.push(index + width);
  }
  return found;
}
