import { assertEquals } from "jsr:@std/assert@1";
import {
  readSkinUploads,
  skinUploadOwner,
  withSkinUpload,
} from "./skin-uploads.ts";

const metadata = {
  name: "x",
  visual_identity: {
    avatarPath: "t/agent-avatars/main.jpg",
    skins: { copywriter: { avatarPath: "t/agent-avatars/skins/c.jpg" } },
    pack_skins: {
      lilo: { campaigner: { avatarPath: "t/agent-avatars/skins/l.jpg" } },
    },
  },
};

Deno.test("classic or no pack art means Carmen's uploads", () => {
  assertEquals(skinUploadOwner(null), "carmen");
  assertEquals(skinUploadOwner("classic"), "carmen");
  assertEquals(skinUploadOwner("lilo"), "lilo");
});

Deno.test("each character reads only its own uploads", () => {
  assertEquals(readSkinUploads(metadata), {
    copywriter: { avatarPath: "t/agent-avatars/skins/c.jpg" },
  });
  assertEquals(readSkinUploads(metadata, "lilo"), {
    campaigner: { avatarPath: "t/agent-avatars/skins/l.jpg" },
  });
  assertEquals(readSkinUploads(null, "lilo"), {});
});

Deno.test(
  "an upload for Lilo leaves Carmen's skins and other fields alone",
  () => {
    const next = withSkinUpload(
      metadata,
      "lilo",
      "cfo",
      "t/agent-avatars/f.jpg",
    );
    assertEquals(readSkinUploads(next), readSkinUploads(metadata));
    assertEquals(Object.keys(readSkinUploads(next, "lilo")).sort(), [
      "campaigner",
      "cfo",
    ]);
    assertEquals(
      (next.visual_identity as Record<string, unknown>).avatarPath,
      "t/agent-avatars/main.jpg",
    );
    const cleared = withSkinUpload(next, "carmen", "copywriter", null);
    assertEquals(readSkinUploads(cleared), {});
    assertEquals(Object.keys(readSkinUploads(cleared, "lilo")).length, 2);
  },
);
