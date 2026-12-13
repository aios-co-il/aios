// The values a Workshop film manifest may name, as the composition in src/ knows them.
export const MOVES = [
  "push",
  "drift-left",
  "drift-right",
  "rise",
  "pull",
  "static",
];
// The transitions of src/workshop-transitions.ts, the end-card designs of
// src/workshop-end-card-layout.ts and its backgrounds of src/workshop-end-card-backdrop.ts.
export const TRANSITIONS = [
  "cut",
  "crossfade",
  "slide",
  "wipe",
  "zoom",
  "skin",
  "whip",
  "ripple",
  "glitch",
];
export const END_CARD_STYLES = ["classic", "bold", "minimal", "split"];
export const END_CARD_BACKGROUNDS = [
  "last-scene",
  "gradient",
  "pattern",
  "particles",
  "light-rays",
  "plain",
];
// The title styles and sizes of workshop-title-styles.ts.
export const TITLE_STYLES = [
  "float",
  "pop",
  "typewriter",
  "slide",
  "reveal",
  "punch",
  "blur",
];
export const TITLE_SIZES = ["small", "medium", "large", "huge"];
// The key-word emphases of src/workshop-title-emphasis.ts.
export const TITLE_EMPHASES = [
  "none",
  "count",
  "underline",
  "circle",
  "stamp",
  "marker",
  "shake",
];
// The graphics over a scene's picture (src/workshop-overlays.ts), "none" left out.
export const OVERLAYS = [
  "bubbles",
  "particles",
  "confetti",
  "light-leak",
  "lower-third",
];
// The film fonts of src/workshop-fonts.ts: their keys and files.
export const FONTS = [
  "heebo",
  "rubik",
  "assistant",
  "secular-one",
  "suez-one",
  "frank-ruhl-libre",
];
export const FONT_FILES = [
  "Heebo-Bold.ttf",
  "Rubik.ttf",
  "Assistant.ttf",
  "SecularOne-Regular.ttf",
  "SuezOne-Regular.ttf",
  "FrankRuhlLibre.ttf",
];
export const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
export const FONT = /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/;
