import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { placeFields } from "./place-fields.ts";
import type { FieldRequest } from "./request.ts";

const at = (x: number, y: number, page = 1): FieldRequest => ({
  type: "signature",
  page,
  x,
  y,
  signerIndex: 0,
});

Deno.test("a field outside the file is refused", () => {
  assertThrows(() => placeFields([at(1, 1, 3)], 1, 2), Error, "has 2 pages");
  assertThrows(() => placeFields([at(90, 1)], 1, 2), Error, "runs off");
  assertThrows(() => placeFields([at(1, 95)], 1, 2), Error, "runs off");
});

Deno.test("the default places of six signers don't overlap", () => {
  const places = placeFields([], 6, 1).map(({ position }) => position);
  const overlapping = places.flatMap((a, i) =>
    places
      .slice(i + 1)
      .filter(
        (b) =>
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      ),
  );
  assertEquals(overlapping, []);
  assertEquals(
    places.every(
      ({ x, y, width, height }) => x + width <= 73 && y + height <= 100,
    ),
    true,
  );
});
