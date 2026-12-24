/** Where each Mini Me pack keeps its pictures (`minime-packs.ts`). */
import type { MinimePackId } from "./minime-packs.ts";

type PackAssets = {
  readonly assetRoot: string;
  /** Carmen role slug → file name under assetRoot. */
  readonly roleFiles: Readonly<Partial<Record<string, string>>>;
  /** Skill slug that shares another role's asset. */
  readonly memberRole: Readonly<Record<string, string>>;
};

export const PACK_ASSETS: Record<
  Exclude<MinimePackId, "classic">,
  PackAssets
> = {
  lilo: {
    assetRoot: "/brand/minime-packs/lilo",
    roleFiles: {
      marketing_manager: "marketing_manager.webp",
      copywriter: "copywriter.webp",
      video_director: "video_director.webp",
      creative_direct: "creative_direct.webp",
      video_editor: "video_editor.webp",
      web_builder: "web_builder.webp",
      automator: "automator.webp",
      cfo: "cfo.webp",
      campaigner: "campaigner.webp",
      seo: "seo.webp",
      analyst: "analyst.webp",
      meeting_bot: "meeting_bot.jpg",
    },
    memberRole: {
      creative_studio: "creative_direct",
    },
  },
  // One picture for now: every role shows זומי himself until role skins exist.
  zumi: {
    assetRoot: "/brand/minime-packs/zumi",
    roleFiles: {
      ...Object.fromEntries(
        [
          "marketing_manager",
          "copywriter",
          "video_director",
          "creative_direct",
          "video_editor",
          "web_builder",
          "automator",
          "cfo",
          "campaigner",
          "seo",
          "analyst",
        ].map((role) => [role, "zumi.webp"]),
      ),
      meeting_bot: "meeting_bot.jpg",
    },
    memberRole: {
      creative_studio: "creative_direct",
    },
  },
};
