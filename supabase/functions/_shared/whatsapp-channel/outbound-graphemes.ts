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

function insideCodeFence(text: string, index: number): boolean {
  const before = text.slice(0, index);
  const fences = before.match(/```/g);
  return fences !== null && fences.length % 2 === 1;
}

export function pickBreakIndex(chunk: string, maxChars: number): number {
  const head = sliceGraphemes(chunk, maxChars);
  if (head.length >= chunk.length) {
    return chunk.length;
  }
  let breakAt = -1;
  for (const marker of ["\n\n", "\n", " "]) {
    const at = head.lastIndexOf(marker);
    if (at > 0 && !insideCodeFence(chunk, at)) {
      breakAt = at + (marker === " " ? 0 : marker.length);
      break;
    }
  }
  let cut = breakAt > 0 ? breakAt : head.length;
  if (insideCodeFence(chunk, cut)) {
    const close = chunk.indexOf("```", cut);
    if (close > 0) {
      cut = close + 3;
    } else {
      const open = chunk.lastIndexOf("```", cut);
      cut = open > 0 ? open : cut;
    }
  }
  return cut;
}
