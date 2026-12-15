import { assertEquals } from "jsr:@std/assert@1";
import { fetchLastMetaCampaignActivity } from "./lastActivity.ts";

type Page = { data: Array<Record<string, string>>; next?: string };

/** A fake Graph API that serves the pages in order and records the URLs it was asked for. */
function graph(pages: Array<Page>) {
  const asked: Array<string> = [];
  const fetchImpl = (url: string) => {
    asked.push(url);
    const page = pages[asked.length - 1];
    const body = page
      ? { data: page.data, paging: page.next ? { next: page.next } : {} }
      : { error: { message: "no page" } };
    return Promise.resolve(new Response(JSON.stringify(body)));
  };
  return { asked, fetchImpl };
}

function entry(at: string, objectType: string, name = "x") {
  return {
    event_time: at,
    translated_event_type: "Ad status updated",
    actor_name: "לאוניד",
    object_name: name,
    object_type: objectType,
  };
}

Deno.test("an oldest-first log is followed to its last page", async () => {
  const { asked, fetchImpl } = graph([
    {
      data: [
        entry("2026-11-12T10:00:00+0000", "AD_SET"),
        entry("2026-11-29T12:18:18+0000", "AD_SET", "שם ישן"),
      ],
      next: "https://graph.facebook.com/page2",
    },
    { data: [entry("2026-12-06T08:54:00+0000", "AD", "10.12")] },
  ]);

  const result = await fetchLastMetaCampaignActivity("t", "act_1", fetchImpl);

  assertEquals(asked.length, 2);
  assertEquals(result.at, "2026-12-06T08:54:00+0000");
  assertEquals(result.object, "10.12");
});

Deno.test(
  "a newest-first log stops after the first page with a match",
  async () => {
    const { asked, fetchImpl } = graph([
      {
        data: [
          entry("2026-12-06T08:56:00+0000", "AD_GROUP", "חדש"),
          entry("2026-11-29T12:18:18+0000", "AD_SET"),
        ],
        next: "https://graph.facebook.com/page2",
      },
    ]);

    const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

    assertEquals(asked.length, 1);
    assertEquals(result.object, "חדש");
  },
);

Deno.test("account-level entries are skipped", async () => {
  const { fetchImpl } = graph([
    { data: [entry("2026-12-06T08:56:00+0000", "AD_ACCOUNT")] },
  ]);

  const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

  assertEquals(result.at, null);
  assertEquals(result.availability, "no_campaign_change_in_30d");
});

Deno.test("a failed later page keeps what the first page found", async () => {
  const { fetchImpl } = graph([
    {
      data: [
        entry("2026-11-01T10:00:00+0000", "CAMPAIGN"),
        entry("2026-11-20T10:00:00+0000", "CAMPAIGN", "קמפיין"),
      ],
      next: "https://graph.facebook.com/page2",
    },
  ]);

  const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

  assertEquals(result.object, "קמפיין");
  assertEquals(result.availability, "available");
});

Deno.test("a failed first page says the API was unavailable", async () => {
  const { fetchImpl } = graph([]);

  const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

  assertEquals(result.availability, "meta_api_unavailable");
});

Deno.test("a same-second page does not stop the paging", async () => {
  const { asked, fetchImpl } = graph([
    {
      data: [
        entry("2026-11-29T12:18:18+0000", "AD"),
        entry("2026-11-29T12:18:18+0000", "AD"),
      ],
      next: "https://graph.facebook.com/page2",
    },
    { data: [entry("2026-12-06T08:54:00+0000", "AD", "חדש")] },
  ]);

  const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

  assertEquals(asked.length, 2);
  assertEquals(result.object, "חדש");
});

Deno.test(
  "an unfinished read with no match says unavailable, not no change",
  async () => {
    const { fetchImpl } = graph([
      {
        data: [entry("2026-12-06T08:56:00+0000", "AD_ACCOUNT")],
        next: "https://graph.facebook.com/page2",
      },
    ]);

    const result = await fetchLastMetaCampaignActivity("t", "1", fetchImpl);

    assertEquals(result.availability, "meta_api_unavailable");
  },
);
