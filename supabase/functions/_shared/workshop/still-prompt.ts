/** The image prompt for one picture of a workshop project, tied to the project's look (look.ts). */

import type { ProjectLook } from "./look.ts";

/** Words to print on the picture come in double quotes (workshop_make_creative's prompt rule). */
const QUOTED = /["“”][^"“”]{2,}["“”]/;

/** Prompt for one picture of the project, tied to the look. */
export function stillPrompt(input: {
  visual: string;
  look: Pick<ProjectLook, "bible">;
  userReferences: number;
  hasAnchor: boolean;
  suffix: string;
  /**
   * The one attached image is this scene's own character reference (the skin or outfit the user
   * gave for it): it replaces the project's references and anchor frame for this picture.
   */
  sceneReference?: boolean;
  /**
   * A scene still carries no text at all (picture-text.ts): quoted words in its description are
   * not drawn either, so the rule to write them is left out.
   */
  noText?: boolean;
}): string {
  const parts: Array<string> = [];
  if (input.look.bible.trim()) {
    parts.push(
      `Style bible, identical in every picture of this project: ${input.look.bible.trim()}`,
    );
  }
  parts.push(`This picture: ${input.visual.trim()}`);
  const rules: Array<string> = [];
  if (input.sceneReference) {
    rules.push(
      "The attached image is this scene's character reference. Draw exactly that character: the same face, hair, skin tone, build, outfit, accessories and colours, with nothing redesigned, restyled or added. Place that character in this picture's setting, framing and action. Where the style bible describes the character's look differently, the reference wins: take only the setting, palette, lighting and rendering from the style bible.",
    );
  } else if (input.userReferences > 0) {
    rules.push(
      `The first ${input.userReferences} attached image(s) are the client's reference. Copy their art style, colour palette, lighting and rendering exactly, and if a person or character appears in them, draw that exact same person (face, hair, build, wardrobe).`,
    );
  }
  if (input.hasAnchor && !input.sceneReference) {
    rules.push(
      "The last attached image is the approved first frame of this project. Keep the same character, wardrobe, rendering style, colour grade and level of detail; only the scene, framing and action change.",
    );
  }
  if (rules.length === 0) {
    rules.push(
      "Keep one consistent character, wardrobe and visual style across the whole project.",
    );
  }
  if (!input.noText && QUOTED.test(input.visual)) {
    rules.push(
      "Write each quoted text exactly once, spelled exactly as given (Hebrew reads right to left), and no other words or letters anywhere in the picture.",
    );
  }
  return [...parts, ...rules, input.suffix].join("\n\n");
}
