// One phrase of the motion captions (workshop-motion-captions.tsx): up to four words on one or
// two lines, Latin runs kept left to right, leaving with a short fade, lift and blur.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { WorkshopCaption, WorkshopWord } from "./manifest";
import {
  LINE_HEIGHT,
  WORD_GAP_EM,
  lineEm,
  ramp,
  type CaptionLayout,
} from "./workshop-layout";
import { MotionWord } from "./workshop-motion-word";

const easeOut = (p: number) => 1 - (1 - p) ** 3;

/** Frames a phrase takes to leave. */
const EXIT = 4;

type Item = { word: WorkshopWord; index: number };

/** A line's words in reading order: consecutive LTR words as one left-to-right run. */
function runsOf(items: Array<Item>) {
  const runs: Array<{ ltr: boolean; items: Array<Item> }> = [];
  for (const item of items) {
    const ltr = item.word.ltr === true;
    const last = runs[runs.length - 1];
    if (last && last.ltr && ltr) {
      last.items.push(item);
    } else {
      runs.push({ ltr, items: [item] });
    }
  }
  return runs;
}

const row = {
  display: "flex",
  flexDirection: "row",
  alignItems: "baseline",
  justifyContent: "center",
  columnGap: `${WORD_GAP_EM}em`,
} as const;

/** One phrase: up to four words on one or two lines. Frames are relative to its Sequence. */
export const Phrase: React.FC<{
  caption: WorkshopCaption;
  from: number;
  layout: CaptionLayout;
  accent: string;
  ink: string;
  keyColor: string;
}> = ({ caption, from, layout, accent, ink, keyColor }) => {
  const frame = useCurrentFrame();
  const now = from + frame;
  const length = caption.endFrame - from;
  const exit = easeOut(ramp(frame - (length - EXIT), EXIT));
  const items = caption.words.map((word, index) => ({ word, index }));
  const lines = [0, 1]
    .map((line) => items.filter((item) => (item.word.line ?? 0) === line))
    .filter((line) => line.length);
  // A long line shrinks to fit the safe width.
  const widest = Math.max(
    1,
    ...lines.map((line) => lineEm(line.map((item) => item.word))),
  );
  const fontSize = Math.max(
    16,
    Math.min(layout.fontSize, Math.floor(layout.safeWidth / widest)),
  );
  const activeUntil = (index: number) => {
    const next = caption.words[index + 1];
    return next
      ? next.startFrame
      : Math.min(caption.endFrame, caption.words[index].endFrame + 4);
  };
  const word = (item: Item) => (
    <MotionWord
      key={`${item.word.startFrame}-${item.index}`}
      word={item.word}
      activeUntil={activeUntil(item.index)}
      now={now}
      accent={accent}
      ink={ink}
      keyColor={keyColor}
    />
  );
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: layout.bottom,
      }}
    >
      <div
        style={{
          height: layout.box,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          // From the top of the box, right under the scene's title card.
          justifyContent: "flex-start",
          alignItems: "center",
          fontSize,
          fontWeight: 800,
          lineHeight: LINE_HEIGHT,
          whiteSpace: "nowrap",
          opacity: 1 - exit,
          transform: `translateY(${(-exit * fontSize * 0.35).toFixed(1)}px) scale(${(1 - 0.05 * exit).toFixed(3)})`,
          filter: exit > 0.05 ? `blur(${(exit * 6).toFixed(1)}px)` : undefined,
        }}
      >
        {lines.map((line, index) => (
          <div key={index} dir="rtl" style={row}>
            {runsOf(line).map((run, r) =>
              run.ltr && run.items.length > 1 ? (
                <div key={`run-${r}`} dir="ltr" style={row}>
                  {run.items.map(word)}
                </div>
              ) : (
                run.items.map(word)
              ),
            )}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
