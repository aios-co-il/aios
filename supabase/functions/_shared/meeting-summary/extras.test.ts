import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
  deriveSummaryExtras,
  deriveSummaryExtrasWithFallback,
  meetingSummaryExtrasModel,
  summaryExtrasForRecording,
} from "./extras.ts";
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
  "deriveSummaryExtrasWithFallback uses markdown when the model fails",
  async () => {
    Deno.env.set("MEETING_SUMMARY_EXTRAS_RETRY_DELAY_MS", "0");
    function failFetch() {
      return Promise.resolve(new Response("error", { status: 500 }));
    }
    const summary = `## תקציר מנהלים
• נקודה

## משימות לביצוע
| משימה | אחראי | דדליין |
| --- | --- | --- |
| לשלוח | דוד | מחר |`;

    const extras = await deriveSummaryExtrasWithFallback(
      {
        apiKey: "oa-key",
        tenantId: "tenant",
        summary,
        meetingDate: null,
        recordingId: "rec",
      },
      failFetch,
    );

    assertEquals(extras?.tasks.length, 1);
    assertEquals(extras?.tasks[0].title, "לשלוח");
  },
);

Deno.test("meetingSummaryExtrasModel defaults to gpt-4o-mini", () => {
  const saved = Deno.env.get("MEETING_SUMMARY_EXTRAS_MODEL");
  Deno.env.delete("MEETING_SUMMARY_EXTRAS_MODEL");
  try {
    assertEquals(meetingSummaryExtrasModel(), "gpt-4o-mini");
  } finally {
    if (saved !== undefined) {
      Deno.env.set("MEETING_SUMMARY_EXTRAS_MODEL", saved);
    }
  }
});

Deno.test(
  "without platform OpenAI key summaryExtrasForRecording uses markdown fallback",
  async () => {
    const saved = Deno.env.get("OPENAI_API_KEY");
    Deno.env.delete("OPENAI_API_KEY");
    try {
      const extras = await summaryExtrasForRecording(
        {} as DbClient,
        "tenant",
        "recording",
        "## תקציר מנהלים\n• ללא משימות",
      );

      assertEquals(extras?.tasks.length, 0);
      assertEquals(extras?.short.includes("ללא משימות"), true);
    } finally {
      if (saved !== undefined) {
        Deno.env.set("OPENAI_API_KEY", saved);
      }
    }
  },
);
