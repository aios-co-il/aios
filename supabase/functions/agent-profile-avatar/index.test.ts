import { assertEquals } from "jsr:@std/assert";
import { describe, it } from "jsr:@std/testing/bdd";

import { fakeSupabaseHttp } from "../_shared/testing/fake-supabase-http.ts";
import {
  servedHandler,
  withRuntime,
} from "../_shared/testing/served-handler.ts";

const SUPABASE_URL = "https://db.test";
const SERVICE_KEY = "service-key";
const CALLER_TOKEN = "caller-token";
const OPEN_ORG = "11111111-1111-4111-8111-111111111111";
const AGENT = "44444444-4444-4444-8444-444444444444";
const PNG = `data:image/png;base64,${btoa("\x89PNG")}`;
const UPLOAD_PREFIX = "/storage/v1/object/entity-attachments/";
const SIGN_PREFIX = "/storage/v1/object/sign/entity-attachments/";

/**
 * Uploads a picture for the agent in OPEN_ORG while the caller's stored active
 * org is another one: storage refuses the caller's own token, as the bucket's
 * policies do then. `agentIsReadable` is the answer of the ai_agents policy (true
 * for a super admin, or when the active org switched after the agent read).
 */
async function uploadPicture(opts: { agentIsReadable: boolean }) {
  const db = fakeSupabaseHttp({
    supabaseUrl: SUPABASE_URL,
    users: { [CALLER_TOKEN]: "user-1" },
    tables: {
      ai_agents: opts.agentIsReadable
        ? [{ id: AGENT, tenant_id: OPEN_ORG }]
        : [],
    },
  });
  const storagePaths: Array<string> = [];

  const response = await withRuntime(
    {
      env: {
        SUPABASE_URL,
        SUPABASE_ANON_KEY: "anon-key",
        SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      },
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const { pathname } = new URL(request.url);
        if (!pathname.startsWith("/storage/")) {
          return await db.fetch(request);
        }
        storagePaths.push(pathname);
        const asService =
          request.headers.get("authorization") === `Bearer ${SERVICE_KEY}`;
        if (!asService) {
          return Response.json(
            { message: "Object not found" },
            { status: 400 },
          );
        }
        return Response.json(
          pathname.startsWith(SIGN_PREFIX)
            ? { signedURL: "/object/sign/picture?token=t" }
            : { Id: "1", Key: "picture" },
        );
      },
    },
    async () => {
      const handler = await servedHandler(
        new URL("./index.ts", import.meta.url),
      );

      return await handler(
        new Request(`${SUPABASE_URL}/functions/v1/agent-profile-avatar`, {
          method: "POST",
          headers: { Authorization: `Bearer ${CALLER_TOKEN}` },
          body: JSON.stringify({
            tenantId: OPEN_ORG,
            agentId: AGENT,
            imageData: PNG,
          }),
        }),
      );
    },
  );

  return { status: response.status, body: await response.json(), storagePaths };
}

describe("agent-profile-avatar", () => {
  it("returns a link when the caller reads the agent from another active org", async () => {
    const { status, body, storagePaths } = await uploadPicture({
      agentIsReadable: true,
    });

    assertEquals(status, 200);
    assertEquals(
      body.avatar_url,
      `${SUPABASE_URL}/storage/v1/object/sign/picture?token=t`,
    );
    assertEquals(
      body.avatar_path.startsWith(`${OPEN_ORG}/agent-avatars/${AGENT}/`),
      true,
    );
    assertEquals(storagePaths, [
      `${UPLOAD_PREFIX}${body.avatar_path}`,
      `${SIGN_PREFIX}${body.avatar_path}`,
    ]);
  });

  it("refuses an agent the caller cannot read and uploads nothing", async () => {
    const { status, storagePaths } = await uploadPicture({
      agentIsReadable: false,
    });

    assertEquals(status, 403);
    assertEquals(storagePaths, []);
  });
});
