/** Fixture rows, recorded calls and toasts shared by the CopyDepartment test and its fakes. */
function createFixture() {
  const copyText = [
    "וריאציה 1 — שקט",
    "כותרת: שקט בבית",
    "גוף: גוף ראשון",
    "CTA: דברו איתנו",
    "",
    "וריאציה 2 — שקט",
    "כותרת: לילה שקט",
    "גוף: גוף שני",
    "CTA: התקשרו",
  ].join("\n");
  const tables: Record<string, Array<Record<string, unknown>>> = {
    marketing_work_items: [
      {
        id: "item-a",
        title: "קמפיין חורף",
        status: "draft",
        current_stage_id: "stage-copy",
        target_channel: null,
        client_id: "client-a",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-10T00:00:00Z",
        payload: {
          department: "copy",
          content_type: "ads",
          brief_text: "בריף חורף",
          client_website: "https://client.example",
          copy_text: copyText,
          copy_concepts: [
            {
              id: "concept-a",
              name: "שקט",
              bigIdea: "בית שקט",
              approved: true,
            },
            { id: "concept-b", name: "חום", bigIdea: "בית חם" },
          ],
        },
      },
      {
        id: "item-b",
        title: "פרויקט שני",
        status: "draft",
        current_stage_id: "stage-copy",
        target_channel: null,
        client_id: null,
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-09T00:00:00Z",
        payload: { department: "copy", content_type: "posts" },
      },
    ],
    marketing_pipeline_stages: [
      { id: "stage-copy", stage_type: "copy" },
      { id: "stage-creative", stage_type: "creative" },
    ],
    clients: [
      {
        id: "client-a",
        name: "חימום בע״מ",
        agency_id: "agency-a",
        website: "https://client.example",
        attachments: [],
      },
    ],
    agencies: [{ id: "agency-a", name: "סוכנות צפון" }],
  };
  const calls: Array<unknown> = [];
  const toasts: Array<string> = [];
  const initial = JSON.stringify(tables);
  return { tables, calls, toasts, initial, hang: { on: false } };
}

export const fixture = createFixture();

/** Calls recorded after the initial loads, without the read queries. */
export function writes() {
  return fixture.calls.filter((call) => {
    const record = call as { invoke?: string; chain?: Array<[string]> };
    return (
      record.invoke ||
      record.chain?.some(([method]) =>
        ["insert", "update", "delete"].includes(method),
      )
    );
  });
}
