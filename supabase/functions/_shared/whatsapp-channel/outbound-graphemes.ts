type GraphemeSegmenter = {
  segment: (text: string) => Iterable<{ segment: string }>;
};

const graphemeSegmenter: GraphemeSegmenter | null =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new (
        Intl as typeof Intl & {
          Segmenter: new (
            locale: string,
            options: { granularity: "grapheme" },
          ) => GraphemeSegmenter;
        }
      ).Segmenter("he", { granularity: "grapheme" })
    : null;

/** The user-perceived characters of [text]; code points when Intl.Segmenter is missing. */
export function graphemes(text: string): Array<string> {
  if (!graphemeSegmenter) {
    return Array.from(text);
  }
  return Array.from(graphemeSegmenter.segment(text), (part) => part.segment);
}

/** How many user-perceived characters [text] has. */
export function graphemeCount(text: string): number {
  if (!graphemeSegmenter) {
    return text.length;
  }
  return [...graphemeSegmenter.segment(text)].length;
}

/** Slice to at most `max` graphemes without splitting emoji sequences. */
export function sliceGraphemes(text: string, max: number): string {
  if (max <= 0 || !text) {
    return "";
  }
  if (!graphemeSegmenter || graphemeCount(text) <= max) {
    return text.length <= max ? text : text.slice(0, max);
  }
  let count = 0;
  let out = "";
  for (const part of graphemeSegmenter.segment(text)) {
    if (count >= max) {
      break;
    }
    out += part.segment;
    count++;
  }
  return out;
}

/** Whether [text] leaves a ``` code block open. */
export function insideOpenFence(text: string): boolean {
  const fences = text.match(/```/g);
  return fences !== null && fences.length % 2 === 1;
}

/**
 * Where to cut [chunk] so the part before stays within [maxChars] graphemes: the last paragraph,
 * line or word break outside a code fence; else the opening of the fence the cut falls in, when
 * that leaves the chunk at least half full, so the block moves to the next chunk whole; else a
 * line inside it, whose fence the caller closes and reopens. Never past maxChars.
 */
export function pickBreakIndex(chunk: string, maxChars: number): number {
  const head = sliceGraphemes(chunk, maxChars);
  if (head.length >= chunk.length) {
    return chunk.length;
  }
  for (const marker of ["\n\n", "\n", " "]) {
    const at = head.lastIndexOf(marker);
    if (at > 0 && !insideOpenFence(chunk.slice(0, at))) {
      return at + (marker === " " ? 0 : marker.length);
    }
  }
  const open = head.lastIndexOf("```");
  if (open > head.length / 2 && insideOpenFence(chunk.slice(0, open + 3))) {
    return open;
  }
  const line = head.lastIndexOf("\n");
  return line > 0 ? line + 1 : head.length;
}
