import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { PublishingStudio } from "./PublishingStudio";

const tables = vi.hoisted<Record<string, Array<Record<string, unknown>>>>(
  () => ({
    publishing_sites: [
      {
        id: "site-a",
        site_key: "site-01",
        name: "נקודת מבט",
        destination_type: "pbn",
        client_id: null,
        connection_id: "project-a",
        base_url: "https://mag.example",
        categories: ["חדשנות"],
        status: "active",
        is_hidden: false,
      },
    ],
    clients: [{ id: "client-a", name: "מרפאת שיניים" }],
    publishing_articles: [
      {
        id: "article-a",
        client_id: "client-a",
        customer_name: "מרפאת שיניים",
        primary_keyword: "השתלות שיניים",
        proposed_topic: "מדריך השתלות",
        target_url: "https://client.example",
        status: "published",
        site_id: "site-a",
        slug: "guide",
        live_url: "https://mag.example/articles/guide",
        source_month: "2026-03-01",
        title: "המדריך המלא להשתלות",
        content: ["פסקה"],
        faq: [],
        infographic: null,
        updated_at: "2026-03-02T00:00:00Z",
      },
    ],
  }),
);

vi.mock("@/integrations/supabase/client", () => {
  /** A query that resolves to the table's fixture rows whatever its filters. */
  function from(table: string) {
    const result = { data: tables[table] ?? [], error: null };
    const query: Record<string, unknown> = {};
    for (const method of ["select", "eq", "order", "limit", "in"]) {
      query[method] = () => query;
    }
    query.then = (resolve: (value: typeof result) => unknown) =>
      Promise.resolve(result).then(resolve);
    return query;
  }
  return {
    supabase: {
      from,
      functions: {
        invoke: vi.fn(async () => ({
          data: {
            success: true,
            projects: [
              {
                id: "project-a",
                name: "aios-magazine-site-01",
                framework: null,
                domains: [{ name: "mag.example", verified: true }],
                deployment: null,
              },
            ],
          },
          error: null,
        })),
      },
    },
  };
});

describe("PublishingStudio", () => {
  it("shows the network and article counts and each tab's rows", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<PublishingStudio tenantId="tenant-a" />));

    expect(await screen.findByText("1 אתרי PBN")).toBeInTheDocument();
    expect(await screen.findByText("1 משימות")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /פורסמו/ }));
    expect(await screen.findAllByText("המדריך המלא להשתלות")).not.toHaveLength(
      0,
    );

    await user.click(screen.getByRole("tab", { name: /אתרים/ }));
    expect(await screen.findAllByText("נקודת מבט")).not.toHaveLength(0);
  });
});
