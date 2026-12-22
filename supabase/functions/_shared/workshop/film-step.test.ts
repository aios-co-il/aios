import { assertStrictEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import {
  ANY_KIND,
  DO_THE_STEP,
  type FilmState,
  nextFilmStep,
} from "./film-step.ts";

/** sha256 of a value's JSON. */
async function digestOf(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Every film state over small scene counts and each flag. */
function grid(): Array<FilmState> {
  const states: Array<FilmState> = [];
  for (const scenes of [0, 1, 3]) {
    for (const withStill of [0, 1, 3]) {
      for (const flags of Array.from({ length: 32 }, (_, bits) => bits)) {
        states.push({
          scenes,
          withStill,
          narrated: (flags & 1) > 0,
          talking: (flags & 2) > 0 ? true : (flags & 4) > 0 ? false : undefined,
          voiceChosen: (flags & 8) > 0,
          producing: (flags & 16) > 0,
        });
      }
    }
  }
  return states;
}

describe("the film step a workshop turn names", () => {
  it("is the one the turn note named before it moved out of turn-note.ts", async () => {
    const steps = grid().map((state) => [state, nextFilmStep(state)]);
    // Taken from develop's turn-note.ts before the move.
    assertStrictEquals(
      await digestOf({ steps, DO_THE_STEP, ANY_KIND }),
      "d8266eee71442abee01f450268852939f3e81f3b5a23f7823b7aab9a1d1d8dce",
    );
  });
});
