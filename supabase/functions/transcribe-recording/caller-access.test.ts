// Who may start a transcription: transcribe-recording reads the recording
// with the service role, so the caller is checked first. The pipeline (service
// role) and users who can see the row pass; anyone else gets the same 404 as
// for a missing recording and nothing is read or written with the service role.
import { assertEquals } from "jsr:@std/assert@1";
import {
  type Call,
  recordNetwork,
  rest,
} from "../_shared/webhook-snapshot/recorded-network.test-fixture.ts";
import { stdServedHandler } from "../create-org-for-client/std-served-handler.test-fixture.ts";

type Handler = (req: Request) => Promise<Response>;

let served: Handler | undefined;

async function handler(): Promise<Handler> {
  if (!served) {
    Deno.env.set("SUPABASE_URL", "http://supabase.test");
    Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-key");
    Deno.env.set("SUPABASE_ANON_KEY", "anon-key");
    served = await stdServedHandler(() => import("./index.ts"));
  }
  return served;
}

const userSees = (call: Call) => call.url.includes("select=id&");
const serviceReads = (call: Call) => call.url.includes("select=*");

async function transcribe(
  authorization: string | null,
  visibleToUser: boolean,
): Promise<{ status: number; body: unknown; calls: Array<Call> }> {
  const network = recordNetwork([
    rest(
      "GET",
      "zoom_recordings",
      visibleToUser ? [{ id: "R1" }] : [],
      userSees,
    ),
    rest(
      "GET",
      "zoom_recordings",
      [{ id: "R1", tenant_id: "T1", file_path: null, audio_file_path: null }],
      serviceReads,
    ),
  ]);
  const saved = [console.log, console.error];
  console.log = console.error = () => {};
  try {
    const headers: Record<string, string> = {
      "content-type": "application/json",
    };
    if (authorization) {
      headers.authorization = authorization;
    }
    const res = await (
      await handler()
    )(
      new Request("http://edge.test/transcribe-recording", {
        method: "POST",
        headers,
        body: JSON.stringify({ recording_id: "R1" }),
      }),
    );
    return { status: res.status, body: await res.json(), calls: network.calls };
  } finally {
    network.restore();
    [console.log, console.error] = saved;
  }
}

function serviceCalls(calls: Array<Call>): Array<string> {
  return calls
    .filter((c) => !userSees(c))
    .map((c) => `${c.method} ${new URL(c.url).pathname}`);
}

Deno.test(
  "no caller, the anon key or another tenant's user get 404 and touch nothing",
  async () => {
    for (const auth of [null, "Bearer anon-key", "Bearer other-tenant-user"]) {
      const { status, body, calls } = await transcribe(auth, false);
      assertEquals(status, 404, String(auth));
      assertEquals(body, { error: "Recording not found" });
      assertEquals(serviceCalls(calls), [], String(auth));
    }
  },
);

Deno.test(
  "a user who can see the recording goes on to transcription",
  async () => {
    const { status, body, calls } = await transcribe(
      "Bearer member-user",
      true,
    );
    assertEquals(status, 400);
    assertEquals(body, {
      error: "No audio file or URL found for this recording",
    });
    assertEquals(serviceCalls(calls), [
      "GET /rest/v1/zoom_recordings",
      "PATCH /rest/v1/zoom_recordings",
      "PATCH /rest/v1/zoom_recordings",
    ]);
  },
);

Deno.test("the service role skips the user check", async () => {
  const { status, calls } = await transcribe("Bearer service-key", false);
  assertEquals(status, 400);
  assertEquals(calls.filter(userSees).length, 0);
});
