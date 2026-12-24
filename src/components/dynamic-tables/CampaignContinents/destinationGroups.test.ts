import { describe, expect, it } from "vitest";
import { destinationGroups, type PlatformCampaign } from "./destinationGroups";

/** A lead campaign of this platform and name. */
function campaign(
  platform: PlatformCampaign["platform"],
  name: string,
): PlatformCampaign {
  return {
    platform,
    name,
    goal: "leads",
    on: true,
    spend: 1,
    impressions: 1,
    clicks: 1,
    results: 1,
  };
}

/** Each group's title with its campaign names, G for Google and F for Meta. */
function grouped(google: Array<string>, facebook: Array<string>) {
  return destinationGroups([
    ...google.map((name) => campaign("google", name)),
    ...facebook.map((name) => campaign("facebook", name)),
  ]).map(({ title, campaigns }) => [
    title,
    ...campaigns.map(
      ({ platform, name }) => `${platform === "google" ? "G" : "F"} ${name}`,
    ),
  ]);
}

describe("destinationGroups", () => {
  it("puts a destination's Google campaign above its Meta one, whatever the spelling", () => {
    expect(
      grouped(
        ["טיול לטנזניה - Pmax", "טיול לפלופונז - Pmax"],
        ["Convs - טיול לטנזינה", "Convs - טיול לפולפונזיה - Copy"],
      ),
    ).toStrictEqual([
      ["טנזניה", "G טיול לטנזניה - Pmax", "F Convs - טיול לטנזינה"],
      ["פלופונז", "G טיול לפלופונז - Pmax", "F Convs - טיול לפולפונזיה - Copy"],
    ]);
  });

  it("matches trips of one destination by the rest of their names", () => {
    expect(
      grouped(
        ["טיול לדרום הודו - Pmax", "טיול להודו בפסטיבל הקומבה מלה - Pmax"],
        ["19.11 - הודו קומבה מלה והולי", "2/10 - טיול לדרום הודו"],
      ),
    ).toStrictEqual([
      [
        "הודו",
        "G טיול לדרום הודו - Pmax",
        "F 2/10 - טיול לדרום הודו",
        "G טיול להודו בפסטיבל הקומבה מלה - Pmax",
        "F 19.11 - הודו קומבה מלה והולי",
      ],
    ]);
  });

  it("joins names that list the same destinations in another order", () => {
    expect(
      grouped(
        ["טיול לפיג'י, סמואה ונואטו - Pmax"],
        ["סמואה ונואטו ופיג׳י - וידאו", "הרצאה על סמואה"],
      ).map((group) => group.length),
    ).toStrictEqual([4]);
  });

  it("keeps one-platform destinations apart, after the shared ones", () => {
    expect(
      grouped(
        ["טיול לדרום קוריאה", "טיול לפרו", "טיול לדרום אפריקה"],
        ["לידים | פרו ובוליביה", "קרנבלים באירופה"],
      ).map(([title]) => title),
    ).toStrictEqual(["פרו", "קוריאה", "דרום אפריקה", "אירופה"]);
  });

  it("pairs by trip style without a destination, and lists the rest last", () => {
    expect(
      grouped(["טיולי חורף - Pmax"], ["הרצאה ראשונה", "מסעות החורף - חדש"]),
    ).toStrictEqual([
      ["חורף", "G טיולי חורף - Pmax", "F מסעות החורף - חדש"],
      [null, "F הרצאה ראשונה"],
    ]);
  });
});
