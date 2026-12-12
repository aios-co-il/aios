import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { WorkshopCaption } from "./manifest";
import { LEAD, captionLayout, inkOn, readableAccent } from "./workshop-layout";
import { Phrase } from "./workshop-motion-phrase";

const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

/**
 * Motion-graphic captions: the narration in phrases of two to four words (render-worker
 * motion-captions.ts), each word springing in as it is said, the spoken word on an accent
 * highlight and the phrase's key word larger in the accent colour. A soft shade behind the
 * phrases keeps them legible over a bright picture.
 */
export const MotionCaptions: React.FC<{
  captions: Array<WorkshopCaption>;
  accent: string;
  fontFamily: string;
}> = ({ captions, accent, fontFamily }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = captionLayout(width, height);
  const ink = inkOn(accent);
  const keyColor = readableAccent(accent);
  let shade = 0;
  for (const caption of captions) {
    const start = caption.startFrame - LEAD;
    if (start - 6 > frame || caption.endFrame + 8 < frame) {
      continue;
    }
    shade = Math.max(
      shade,
      interpolate(
        frame,
        [
          start - 6,
          start,
          Math.max(start + 1, caption.endFrame),
          caption.endFrame + 8,
        ],
        [0, 1, 1, 0],
        clamp,
      ),
    );
  }
  return (
    <AbsoluteFill style={{ fontFamily, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          // Centred on the box's first line and a half, where most phrases sit.
          bottom: layout.bottom - Math.round(layout.box * 0.15),
          height: Math.round(layout.box * 1.6),
          background:
            "radial-gradient(ellipse 62% 50% at 50% 50%, rgba(2,6,14,0.62) 0%, rgba(2,6,14,0.38) 45%, rgba(2,6,14,0) 100%)",
          opacity: shade,
        }}
      />
      {captions.map((caption) => {
        const from = Math.max(0, caption.startFrame - LEAD);
        return (
          <Sequence
            key={`motion-${caption.startFrame}`}
            from={from}
            durationInFrames={Math.max(1, caption.endFrame - from)}
            layout="none"
          >
            <Phrase
              caption={caption}
              from={from}
              layout={layout}
              accent={accent}
              ink={ink}
              keyColor={keyColor}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
