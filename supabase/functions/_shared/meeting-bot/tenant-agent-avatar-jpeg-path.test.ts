import { assertEquals, assertStrictEquals } from "jsr:@std/assert@1";
import {
  tenantAgentAvatarJpegPath,
  tenantAgentAvatarJpegPathRejected,
} from "./tenant-agent-avatar-jpeg-path.ts";

const TENANT = "t1-org";

Deno.test("a valid org avatar jpeg path is accepted", () => {
  assertEquals(
    tenantAgentAvatarJpegPath(TENANT, `${TENANT}/agent-avatars/face.jpeg`),
    `${TENANT}/agent-avatars/face.jpeg`,
  );
  assertEquals(
    tenantAgentAvatarJpegPath(
      TENANT,
      `${TENANT}/agent-avatars/agent-1/a1b2.jpg`,
    ),
    `${TENANT}/agent-avatars/agent-1/a1b2.jpg`,
  );
});

Deno.test("directory traversal in an avatar path is rejected", () => {
  assertStrictEquals(
    tenantAgentAvatarJpegPath(
      TENANT,
      `${TENANT}/agent-avatars/../../other/agent-avatars/x.jpeg`,
    ),
    null,
  );
  assertStrictEquals(tenantAgentAvatarJpegPathRejected("a/../b"), true);
});

Deno.test("another tenant's avatar prefix is rejected", () => {
  assertStrictEquals(
    tenantAgentAvatarJpegPath(
      TENANT,
      "T1/agent-avatars/../../T3/agent-avatars/x.jpg",
    ),
    null,
  );
  assertStrictEquals(
    tenantAgentAvatarJpegPath(TENANT, "other/agent-avatars/x.jpeg"),
    null,
  );
});

Deno.test("encoded traversal and unsafe characters are rejected", () => {
  assertStrictEquals(
    tenantAgentAvatarJpegPath(
      TENANT,
      `${TENANT}/agent-avatars/%2e%2e%2fx.jpeg`,
    ),
    null,
  );
  assertStrictEquals(
    tenantAgentAvatarJpegPath(TENANT, `${TENANT}/agent-avatars/a\\b.jpeg`),
    null,
  );
  assertStrictEquals(
    tenantAgentAvatarJpegPath(TENANT, `/${TENANT}/agent-avatars/x.jpeg`),
    null,
  );
});
