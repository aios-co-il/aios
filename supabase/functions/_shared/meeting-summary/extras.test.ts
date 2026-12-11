import { assertEquals } from "jsr:@std/assert@1";
import { deriveSummaryExtras } from "./extras.ts";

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
