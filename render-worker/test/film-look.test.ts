import { describe, expect, test } from "vitest";
import {
  END_CARD_STYLES,
  SCENE_TRANSITIONS,
  endCardBackgroundOf,
  endCardGlassOf,
  endCardStyleOf,
  sceneTransitionOf,
} from "../src/compose/film-look.ts";
import { isSkinSwitch } from "../src/compose/skin-switch.ts";
import { buildTimeline } from "../src/compose/timeline.ts";
import {
  sceneTransition,
  transitionFrames,
} from "../src/compose/workshop-edit.ts";
import { buildWorkshopManifest } from "../src/compose/workshop-manifest.ts";
import { loadFilmSources } from "../src/jobs/film-sources.ts";
import { loadFilmSettings } from "../src/jobs/film-settings.ts";
import {
  END_CARD_STYLES as CARMEN_END_CARDS,
  SCENE_TRANSITIONS as CARMEN_TRANSITIONS,
} from "../../supabase/functions/_shared/workshop/film-look.ts";
import { runOf, sceneOf, timelineOf } from "./fakes.ts";
import type { TimelineScene } from "../src/compose/types.ts";
import type { FilmPayload, RowMeta } from "../src/jobs/types.ts";

const scene = (
  id: string,
  extra: Partial<TimelineScene> & { position?: number } = {},
) => ({
  id,
  position: 1,
  clipPath: `${id}.mp4`,
  durationS: 2,
  ...extra,
});

/** How the film moves between scenes and closes (film-look.ts). */
describe("film look", () => {
  test("only names Carmen can choose reach the film", () => {
    expect([...CARMEN_TRANSITIONS]).toEqual(SCENE_TRANSITIONS);
    expect([...CARMEN_END_CARDS]).toEqual(END_CARD_STYLES);
    expect(sceneTransitionOf("glitch")).toBe("glitch");
    expect(sceneTransitionOf("skin")).toBeNull();
    expect(sceneTransitionOf("<script>")).toBeNull();
    expect(endCardStyleOf("bold")).toBe("bold");
    expect(endCardStyleOf(3)).toBeNull();
  });

  test("a chosen whip, ripple or glitch is kept, at its own length", () => {
    for (const type of ["whip", "ripple", "glitch"]) {
      expect(sceneTransition(2, type)).toBe(type);
    }
    expect(transitionFrames(90, 90, "whip")).toBe(9);
    expect(transitionFrames(90, 90, "glitch")).toBe(8);
    expect(transitionFrames(90, 90, "ripple")).toBe(20);
    expect(transitionFrames(90, 30, "ripple")).toBe(10);
    // The first scene still opens from black, and the others keep the cycle's 15 frames.
    expect(sceneTransition(0, "whip")).toBe("cut");
    expect(transitionFrames(90, 90, "slide")).toBe(15);
  });

  test("a scene's own transition wins over a skin switch", () => {
    const before = { pictureKey: "a" };
    expect(
      isSkinSwitch(before, { pictureKey: "b" }, { soundDesign: true }),
    ).toBe(true);
    expect(
      isSkinSwitch(
        before,
        { pictureKey: "b", transition: "ripple" },
        { soundDesign: true },
      ),
    ).toBe(false);
  });

  test("the scene's transition and the film's end card reach the manifest", () => {
    const timeline = buildTimeline(
      [
        scene("a"),
        scene("b", { position: 2, transition: "whip" }),
        scene("c", { position: 3, transition: "ripple" }),
      ],
      { endCardStyle: "minimal" },
    );
    expect(timeline.endCardStyle).toBe("minimal");
    expect(timeline.scenes[1].transition).toBe("whip");
    const { manifest } = buildWorkshopManifest(
      timelineOf({
        ...timeline,
        aspect: "9:16",
        scenes: [
          sceneOf({ id: "a", durationS: 2, clipPath: "a.mp4" }),
          sceneOf({
            id: "b",
            durationS: 2,
            clipPath: "b.mp4",
            transition: "whip",
          }),
          sceneOf({
            id: "c",
            durationS: 2,
            clipPath: "c.mp4",
            transition: "ripple",
          }),
          sceneOf({
            id: "d",
            durationS: 2,
            clipPath: "d.mp4",
            transition: "glitch",
          }),
        ],
      }),
    );
    expect(manifest.endCardStyle).toBe("minimal");
    expect(manifest.scenes.map((s) => s.transition)).toStrictEqual([
      "cut",
      "whip",
      "ripple",
      "glitch",
    ]);
    expect(manifest.scenes.map((s) => s.transitionFrames)).toStrictEqual([
      0, 9, 20, 8,
    ]);
    const plain = buildWorkshopManifest(
      timelineOf({
        aspect: "9:16",
        scenes: [sceneOf(scene("x"))],
      }),
    );
    expect(plain.manifest.endCardStyle).toBeUndefined();
  });

  test("the run reads the scene's meta.transition and the film's end_card_style", async () => {
    const row = (meta: RowMeta) => ({
      id: "s1",
      position: 1,
      overlay_text: "",
      voiceover_text: "",
      duration_s: 3,
      clip_asset_id: "clip-1",
      meta,
    });
    const sourcesFor = async (meta: RowMeta) => {
      const db = {
        select: async (table: string, query: string) => {
          if (!query.includes("tenant_id=eq.t1")) {
            return [];
          }
          if (table === "marketing_video_scenes") {
            return [row(meta)];
          }
          if (table === "marketing_assets") {
            return [{ id: "clip-1", type: "video_clip", url: "t1/c.mp4" }];
          }
          return [];
        },
      };
      const run = runOf({ id: "r1", tenant_id: "t1", item_id: "i1" });
      return (await loadFilmSources(db, run)).scenes[0];
    };
    expect((await sourcesFor({ transition: "glitch" })).transition).toBe(
      "glitch",
    );
    expect((await sourcesFor({ transition: "spin" })).transition).toBeNull();
    const settingsFor = (video: FilmPayload) =>
      loadFilmSettings(
        { select: async () => [{ payload: { video } }] },
        runOf({ item_id: "i1", tenant_id: "t1" }),
      );
    expect((await settingsFor({ end_card_style: "split" })).endCardStyle).toBe(
      "split",
    );
    expect((await settingsFor({ end_card_style: "neon" })).endCardStyle).toBe(
      null,
    );
  });

  test("the film's end-card background and glass are read and reach the manifest", async () => {
    expect(endCardBackgroundOf("light-rays")).toBe("light-rays");
    expect(endCardBackgroundOf("neon")).toBeNull();
    expect(endCardGlassOf(true)).toBe(true);
    expect(endCardGlassOf("true")).toBe(false);
    const settingsFor = (video: FilmPayload) =>
      loadFilmSettings(
        { select: async () => [{ payload: { video } }] },
        runOf({ item_id: "i1", tenant_id: "t1" }),
      );
    const chosen = await settingsFor({
      end_card_background: "particles",
      end_card_glass: true,
    });
    expect(chosen.endCardBackground).toBe("particles");
    expect(chosen.endCardGlass).toBe(true);
    const unknown = await settingsFor({
      end_card_background: "neon",
      end_card_glass: "yes",
    });
    expect(unknown.endCardBackground).toBeNull();
    expect(unknown.endCardGlass).toBe(false);
    const timeline = buildTimeline([scene("a")], {
      endCardBackground: chosen.endCardBackground,
      endCardGlass: chosen.endCardGlass,
    });
    const { manifest } = buildWorkshopManifest(
      timelineOf({
        ...timeline,
        aspect: "9:16",
        scenes: [sceneOf({ id: "a", durationS: 2, clipPath: "a.mp4" })],
      }),
    );
    expect(manifest.endCardBackground).toBe("particles");
    expect(manifest.endCardGlass).toBe(true);
    // Unset, the film decides (its last scene, no glass): the manifest carries neither.
    const plain = buildWorkshopManifest(
      timelineOf({
        ...buildTimeline([scene("a")]),
        aspect: "9:16",
        scenes: [sceneOf({ id: "a", durationS: 2, clipPath: "a.mp4" })],
      }),
    );
    expect(plain.manifest.endCardBackground).toBeUndefined();
    expect(plain.manifest.endCardGlass).toBeUndefined();
  });
});
