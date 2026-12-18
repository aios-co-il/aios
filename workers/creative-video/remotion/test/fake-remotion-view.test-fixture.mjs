// A stand-in for the "remotion" package when its views render with react-dom/server: the frame
// and video size come from `view`, a Sequence shows its children only inside its frames (and
// counts their frames from its start), and every element keeps its props in the markup.
import React from "react";

export const view = { frame: 0, fps: 30, width: 1080, height: 1920 };

const SequenceStart = React.createContext(0);

function tag(name) {
  return function Element({ children, style, ...rest }) {
    return React.createElement(
      `x-${name}`,
      { "data-props": JSON.stringify(rest), style },
      children,
    );
  };
}

function useCurrentFrame() {
  return view.frame - React.useContext(SequenceStart);
}

function Sequence({
  from = 0,
  durationInFrames = Infinity,
  children,
  ...rest
}) {
  const start = React.useContext(SequenceStart) + from;
  const frame = view.frame - start;
  if (frame < 0 || frame >= durationInFrames) {
    return null;
  }
  return React.createElement(
    SequenceStart.Provider,
    { value: start },
    tag("sequence")({ from, durationInFrames, children, ...rest }),
  );
}

/** Piecewise-linear over every point of `range`, clamped where asked. */
export function interpolate(input, range, output, options = {}) {
  if (input < range[0]) {
    if (options.extrapolateLeft === "clamp") {
      return output[0];
    }
  }
  if (input > range.at(-1)) {
    if (options.extrapolateRight === "clamp") {
      return output.at(-1);
    }
  }
  let i = 0;
  while (i < range.length - 2 && input > range[i + 1]) {
    i++;
  }
  const t = (input - range[i]) / (range[i + 1] - range[i]);
  return output[i] + (output[i + 1] - output[i]) * t;
}

/** A settling curve that depends on every spring setting it is given. */
export function spring({ frame, fps, config = {}, from = 0, to = 1 }) {
  const { damping = 10, stiffness = 100, mass = 1 } = config;
  const settle = 1 - Math.exp((-frame / fps) * (stiffness / (damping * mass)));
  return from + (to - from) * settle;
}

export const remotionFake = {
  AbsoluteFill: tag("fill"),
  Audio: tag("audio"),
  Img: tag("img"),
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig: () => view,
  staticFile: (name) => `/static/${name}`,
};
