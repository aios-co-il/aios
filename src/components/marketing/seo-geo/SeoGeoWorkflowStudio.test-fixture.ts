import { seoDb as db } from "../departments/SeoGeoDepartment.test-fixture";

/** Answer each SEO function with a success, and seed item-1's program, keywords and entries. */
export function seedStudio() {
  db.invoke.mockImplementation(async (name: string) => ({
    data: replies[name],
    error: null,
  }));
  Object.assign(db.tables, {
    seo_geo_programs: [
      {
        id: "program-1",
        tenant_id: "tenant-1",
        client_id: "client-1",
        work_item_id: "item-1",
        wordpress_site_id: "site-1",
        auto_approve: false,
      },
    ],
    seo_geo_keywords: [
      {
        id: "kw-1",
        work_item_id: "item-1",
        keyword: "אבטחת מידע",
        promoted: true,
        source: "ahrefs",
        intent: "מסחרי",
        evidence: "KD 20",
        priority: "high",
      },
      {
        id: "kw-2",
        work_item_id: "item-1",
        keyword: "SOC",
        promoted: false,
        source: "plan",
        intent: null,
        evidence: null,
        priority: null,
      },
    ],
    seo_geo_calendar_entries: [
      entry("e1", "2026-10-05", "pending", "planned"),
      entry("e2", "2026-10-12", "approved", "planned"),
      entry("e3", "2026-10-20", "auto_approved", "draft", {
        live_url: "https://one.example/a",
      }),
      entry("e4", "2026-11-02", "pending", "planned"),
    ],
  });
}

const replies: Record<string, unknown> = {
  "marketing-seo-materialize": { entries: 4, keywords: 7 },
  "marketing-seo-generate-entry": { ok: true },
  "marketing-seo-publish-due": { published: 2 },
  "marketing-seo-chat": { reply: "בוצע", actions: ["approve_all"] },
};

/** One calendar entry of item-1. */
function entry(
  id: string,
  date: string,
  approval: string,
  generation: string,
  extra = {},
) {
  return {
    id,
    work_item_id: "item-1",
    tenant_id: "tenant-1",
    title: `מאמר ${id}`,
    scheduled_date: date,
    approval_status: approval,
    generation_status: generation,
    ...extra,
  };
}
