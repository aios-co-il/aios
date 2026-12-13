import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { deriveSummaryExtras, summaryExtrasForRecording } from "./extras.ts";
import type { DbClient } from "../supabase-clients.ts";

const input = {
  apiKey: "oa-key",
  tenantId: "tenant",
  summary: "## סיכום",
  meetingDate: "2026-12-09",
};

Deno.test(
  "deriveSummaryExtras sends the meeting date and parses the reply",
  async () => {
    const bodies: Array<Record<string, unknown>> = [];
    function fakeFetch(_url: string | URL | Request, init?: RequestInit) {
      bodies.push(JSON.parse(String(init?.body)));
      const content = JSON.stringify({ short: "• קצר", tasks: [] });
      return Promise.resolve(
        Response.json({ choices: [{ message: { content } }] }),
      );
    }

    const extras = await deriveSummaryExtras(
      {
        apiKey: "oa-key",
        tenantId: "tenant",
        summary: "## סיכום",
        meetingDate: "2026-12-09",
      },
      fakeFetch,
    );

    assertEquals(extras, { short: "• קצר", tasks: [] });
    const messages = bodies[0].messages as Array<{ content: string }>;
    assertEquals(
      messages[1].content.startsWith("תאריך הפגישה: 2026-12-09"),
      true,
    );
  },
);

Deno.test("a stalled extras request is aborted at the deadline", async () => {
  function stalledFetch(_url: string | URL | Request, init?: RequestInit) {
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(init.signal?.reason),
      );
    });
  }

  await assertRejects(() => deriveSummaryExtras(input, stalledFetch, 10));
});

Deno.test(
  "without the platform OpenAI key the extras are skipped",
  async () => {
    const saved = Deno.env.get("OPENAI_API_KEY");
    Deno.env.delete("OPENAI_API_KEY");
    try {
      const extras = await summaryExtrasForRecording(
        {} as DbClient,
        "tenant",
        "recording",
        "## סיכום",
      );

      assertEquals(extras, null);
    } finally {
      if (saved !== undefined) {
        Deno.env.set("OPENAI_API_KEY", saved);
      }
    }
  },
);
