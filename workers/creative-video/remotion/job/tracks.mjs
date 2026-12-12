// The frame-timed parts of a v3 Workshop film: music loops, volume envelopes and captions,
// each checked against the film's length.
import { assert } from "./check.mjs";

export function unit(n, fallback) {
  return typeof n === "number" && n >= 0 && n <= 1 ? n : fallback;
}

export function text(value, max) {
  return String(value ?? "").slice(0, max);
}

/** The readers of a film totalFrames long, and its frame check. */
export function trackReaders(totalFrames) {
  function frameNo(n) {
    return Number.isInteger(n) && n >= 0 && n <= totalFrames;
  }

  /** Volume keyframes: strictly increasing frames, volumes between 0 and 1. */
  function envelopeOf(env) {
    if (!env) {
      return null;
    }
    const { frames, volumes } = env;
    assert(
      Array.isArray(frames) &&
        Array.isArray(volumes) &&
        frames.length >= 2 &&
        frames.length === volumes.length &&
        frames.length <= 4000 &&
        frames.every((f, i) => frameNo(f) && (i === 0 || f > frames[i - 1])) &&
        volumes.every((v) => unit(v, -1) >= 0),
      "Invalid music envelope",
    );
    return { frames, volumes };
  }

  /**
   * Copies of the music track that cover the film: each inside it, fades within its length. At
   * most 50 (render-worker music-bed.ts MAX_MUSIC_LOOPS).
   */
  function musicLoopsOf(list) {
    if (list === undefined || list === null) {
      return null;
    }
    assert(Array.isArray(list) && list.length <= 50, "Invalid music loops");
    return list.map((loop) => {
      assert(
        frameNo(loop?.startFrame) &&
          Number.isInteger(loop?.frameCount) &&
          loop.frameCount > 0 &&
          loop.startFrame + loop.frameCount <= totalFrames &&
          [loop.fadeInFrames, loop.fadeOutFrames].every(
            (n) => Number.isInteger(n) && n >= 0 && n <= loop.frameCount,
          ),
        "Invalid music loop",
      );
      return {
        startFrame: loop.startFrame,
        frameCount: loop.frameCount,
        fadeInFrames: loop.fadeInFrames,
        fadeOutFrames: loop.fadeOutFrames,
      };
    });
  }

  /**
   * Caption lines: frame-timed words, at most 2000 lines of 12 words. A motion caption's word
   * also says its line (0 or 1), whether it is the key word and whether it reads left to right.
   */
  function captionsOf(list) {
    if (!Array.isArray(list)) {
      return [];
    }
    assert(list.length <= 2000, "Too many captions");
    return list.map((line) => {
      assert(
        frameNo(line?.startFrame) &&
          frameNo(line?.endFrame) &&
          line.endFrame > line.startFrame &&
          Array.isArray(line.words) &&
          line.words.length > 0 &&
          line.words.length <= 12,
        "Invalid caption",
      );
      return {
        startFrame: line.startFrame,
        endFrame: line.endFrame,
        words: line.words.map((word) => {
          assert(
            frameNo(word?.startFrame) &&
              frameNo(word?.endFrame) &&
              [undefined, 0, 1].includes(word.line) &&
              [undefined, true, false].includes(word.key) &&
              [undefined, true, false].includes(word.ltr),
            "Invalid caption word",
          );
          return {
            text: text(word.text, 40),
            startFrame: word.startFrame,
            endFrame: word.endFrame,
            line: word.line === 1 ? 1 : 0,
            key: word.key === true,
            ltr: word.ltr === true,
          };
        }),
      };
    });
  }

  return { frameNo, envelopeOf, musicLoopsOf, captionsOf };
}
