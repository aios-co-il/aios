import { createElement } from "react";
import { mergePersonas, type CarmenPersona } from "./carmenPersonas";

const builtin = mergePersonas([], "me")[0];

/** Characters the editor opens on: none, a built-in, and created ones. */
export const editorPersonas: Array<CarmenPersona | null> = [
  null,
  builtin,
  {
    ...builtin,
    key: "row-1",
    builtinKey: null,
    rowId: "row-1",
    ownerUserId: null,
    orgRowId: "row-1",
    displayName: "לילי",
    callWords: ["לילי", "lily"],
    look: "character",
    mood: null,
    soul: "לעזור",
  },
];

export const characterEditor = createElement(
  "div",
  { "data-testid": "character-editor" },
  "character editor",
);
