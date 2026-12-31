import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { saveCardLinks, visitorLinks } from "./links.ts";

/** The addresses found in one visitor message. */
function urls(content: string): Array<string> {
  return visitorLinks([{ role: "visitor", content }]).map((l) => l.url);
}

Deno.test("every link he sent is kept, named by its site", () => {
  const links = visitorLinks([
    {
      role: "visitor",
      content:
        "האתר example.co.il, ויש גם:\nhttps://www.instagram.com/shop.demo/?hl=he\nhttps://www.facebook.com/demo.",
    },
    { role: "lilo", content: "תודה! https://bot.example.com" },
    {
      role: "visitor",
      content:
        "והלוגו (https://drive.google.com/drive/folders/1AbC?usp=sharing), וגם www.tiktok.com/@demo ושוב example.co.il",
    },
  ]);
  assertEquals(links, [
    { name: "example.co.il", url: "https://example.co.il/" },
    {
      name: "אינסטגרם",
      url: "https://www.instagram.com/shop.demo/?hl=he",
    },
    { name: "פייסבוק", url: "https://www.facebook.com/demo" },
    {
      name: "גוגל דרייב",
      url: "https://drive.google.com/drive/folders/1AbC?usp=sharing",
    },
    { name: "טיקטוק", url: "https://www.tiktok.com/@demo" },
  ]);
});

Deno.test("text that is not a web address is not a link", () => {
  assertEquals(
    urls("המייל שלי dana@example.com, קובץ logo.png, מחיר 3.500"),
    [],
  );
  assertEquals(urls("javascript:alert(1) https://user:pass@example.com/"), []);
  assertEquals(urls("בלי קישורים."), []);
});

Deno.test(
  "links go to the client's card when there is one, else the lead's",
  async () => {
    const calls: Array<unknown> = [];
    const db = {
      rpc: (_name: string, args: unknown) => {
        calls.push(args);
        return Promise.resolve({ data: null, error: null });
      },
    } as unknown as DbClient;
    const links = [{ name: "x.com", url: "https://x.com/" }];

    await saveCardLinks(
      db,
      { tenantId: "org-1", clientId: "client-1", leadId: "lead-1" },
      links,
    );
    await saveCardLinks(
      db,
      { tenantId: "org-1", clientId: null, leadId: "lead-1" },
      links,
    );
    await saveCardLinks(
      db,
      { tenantId: "org-1", clientId: null, leadId: null },
      links,
    );

    assertEquals(calls, [
      {
        p_tenant_id: "org-1",
        p_client_id: "client-1",
        p_lead_id: undefined,
        p_links: links,
      },
      {
        p_tenant_id: "org-1",
        p_client_id: undefined,
        p_lead_id: "lead-1",
        p_links: links,
      },
    ]);
  },
);
