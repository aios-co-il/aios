import { describe, expect, it } from "vitest";
import { personaPicturePath, personaSkinAvatars } from "./personaSkinAvatars";

const made = {
  look: "character",
  imagePath: "t1/agent-avatars/personas/drafts/a.png",
  skinPaths: { cfo: "t1/agent-avatars/personas/p1/cfo-1.png" },
};

describe("a picked character's own pictures", () => {
  it("replace the org's skins with the character's own", () => {
    expect(personaPicturePath(made)).toBe(made.imagePath);
    expect(personaSkinAvatars(made)).toEqual({
      cfo: { avatarPath: "t1/agent-avatars/personas/p1/cfo-1.png" },
    });
  });

  it("leave the org's pictures for a character without one, or in another look", () => {
    expect(personaSkinAvatars({ ...made, imagePath: null })).toBeNull();
    expect(personaSkinAvatars({ ...made, look: "minime" })).toBeNull();
    expect(personaPicturePath(null)).toBeUndefined();
  });
});
