import { describe, expect, it } from "vitest";
import { clearFlatBackground } from "./clearFlatBackground";
import { type Pixels } from "./pixels";

const SIZE = 60;

/** A square picture painted by a function of each pixel's place. */
function picture(paint: (x: number, y: number) => Array<number>): Pixels {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      data.set(paint(x, y), (y * SIZE + x) * 4);
    }
  }
  return { data, width: SIZE, height: SIZE };
}

/** Whether a place is in the square between two diagonal corners. */
function inside(x: number, y: number, from: number, to: number) {
  return x >= from && x < to && y >= from && y < to;
}

/** How opaque the picture is at a place. */
function alphaAt({ data }: Pixels, x: number, y: number) {
  return data[(y * SIZE + x) * 4 + 3];
}

const WHITE = [254, 254, 254, 255];
const GREEN = [20, 140, 60, 255];

describe("clearFlatBackground", () => {
  it("clears a white background and keeps the white inside the character", () => {
    const pixels = picture((x, y) =>
      inside(x, y, 15, 45) && !inside(x, y, 28, 32) ? GREEN : WHITE,
    );
    expect(clearFlatBackground(pixels)).toBe("cleared");
    expect(alphaAt(pixels, 0, 0)).toBe(0);
    expect(alphaAt(pixels, 15, 15)).toBe(255);
    expect(alphaAt(pixels, 30, 30)).toBe(255);
  });

  it("keeps an off-white character on white", () => {
    const pixels = picture((x, y) =>
      inside(x, y, 15, 45) ? [232, 230, 228, 255] : WHITE,
    );
    expect(clearFlatBackground(pixels)).toBe("cleared");
    expect(alphaAt(pixels, 30, 30)).toBe(255);
    expect(alphaAt(pixels, 2, 2)).toBe(0);
  });

  it("leaves a picture that is already cut out", () => {
    const pixels = picture((x, y) =>
      inside(x, y, 15, 45) ? GREEN : [0, 0, 0, 0],
    );
    const before = pixels.data.slice();
    expect(clearFlatBackground(pixels)).toBe("transparent");
    expect(pixels.data).toEqual(before);
  });

  it("leaves a picture whose character casts a soft shadow on the background", () => {
    const pixels = picture((x, y) => {
      const fromCentre = Math.hypot(x - 30, y - 30);
      const grey = 254 - Math.max(0, 25 - fromCentre) * 1.2;
      return inside(x, y, 26, 34) ? GREEN : [grey, grey, grey, 255];
    });
    const before = pixels.data.slice();
    expect(clearFlatBackground(pixels)).toBe("kept");
    expect(pixels.data).toEqual(before);
  });

  it("leaves a photo's background and an empty picture", () => {
    const photo = picture((x, y) => [x * 4, y * 4, 90, 255]);
    const before = photo.data.slice();
    expect(clearFlatBackground(photo)).toBe("kept");
    expect(photo.data).toEqual(before);
    expect(clearFlatBackground(picture(() => WHITE))).toBe("kept");
  });
});
