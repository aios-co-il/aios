// A stand-in for the "remotion" package when its views render with react-dom/server: the frame
// and video size come from `view`, and every element keeps its props in the markup.
import React from "react";

export const view = { frame: 0, fps: 30, width: 1080, height: 1920 };

function tag(name) {
  return function Element({ children, style, ...rest }) {
    return React.createElement(
      `x-${name}`,
      { "data-props": JSON.stringify(rest), style },
      children,
    );
  };
}

export function interpolate(input, range, output, options = {}) {
  const [a, b] = range.length === 2 ? range : [range[0], range.at(-1)];
  const [c, d] = output.length === 2 ? output : [output[0], output.at(-1)];
  let t = (input - a) / (b - a);
  if (options.extrapolateLeft === "clamp") {
    t = Math.max(t, 0);
  }
  if (options.extrapolateRight === "clamp") {
    t = Math.min(t, 1);
  }
  return c + (d - c) * t;
}

export function spring({ frame, fps, config }) {
  return (Math.min(1, frame / fps) * (config?.damping ?? 10)) / 200;
}

export const remotionFake = {
  AbsoluteFill: tag("fill"),
  Audio: tag("audio"),
  Img: tag("img"),
  Sequence: tag("sequence"),
  interpolate,
  spring,
  useCurrentFrame: () => view.frame,
  useVideoConfig: () => view,
  staticFile: (name) => `/static/${name}`,
};
