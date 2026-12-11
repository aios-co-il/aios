/** Fixture rows, recorded calls and toasts shared by the CreativeDepartment test and its fakes. */
function createFixture() {
  const tables: Record<string, Array<Record<string, unknown>>> = {
    marketing_work_items: [
      {
        id: "creative-static",
        title: "מודעת סטטי",
        status: "draft",
        client_id: "client-a",
        current_stage_id: "stage-creative",
        pipeline_id: "pipe-a",
        target_channel: "creative",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-10T05:00:00Z",
        payload: {
          department: "creative",
          project_type: "static",
          format: "1:1",
          brief_text: "בריף סטטי",
          copy_text: "קופי משויך לסטטי",
          linked_copy_title: "פרויקט קופי א",
          approved_concepts: [
            {
              id: "concept-a",
              name: "קונספט א",
              bigIdea: "רעיון גדול",
              visualLanguage: "צבעוני",
              hook: "הוק חזק",
            },
          ],
          variations: [
            {
              id: "var-a",
              name: "וריאציה א",
              imageUrl: "https://img.example/a.png",
              format: "1:1",
              layers: [],
              comments: [{ id: "c-1", text: "הערה ראשונה" }],
              createdAt: "2026-12-09T00:00:00.000Z",
            },
            {
              id: "var-b",
              name: "וריאציה ב",
              imageUrl: "https://img.example/b.png",
              format: "1:1",
              layers: [],
              comments: [],
              createdAt: "2026-12-08T00:00:00.000Z",
            },
          ],
        },
      },
      {
        id: "creative-video",
        title: "סרטון חורף",
        status: "draft",
        client_id: "client-a",
        current_stage_id: "stage-creative",
        pipeline_id: "pipe-a",
        target_channel: "video",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-10T04:00:00Z",
        payload: {
          department: "creative",
          project_type: "video",
          format: "9:16",
        },
      },
      {
        id: "copy-a",
        title: "קופי חורף",
        status: "draft",
        client_id: "client-a",
        current_stage_id: "stage-copy",
        updated_at: "2026-12-10T00:00:00Z",
        payload: {
          department: "copy",
          brief_text: "בריף חורף",
          copy_text: "וריאציה 1 — שקט\nכותרת: שקט בבית\nגוף: גוף\nCTA: עכשיו",
          copy_concepts: [
            {
              id: "concept-a",
              name: "שקט",
              bigIdea: "בית שקט",
              approved: true,
            },
          ],
        },
      },
    ],
    marketing_pipeline_stages: [
      { id: "stage-copy", stage_type: "copy" },
      { id: "stage-creative", stage_type: "creative" },
    ],
    clients: [{ id: "client-a", name: "חימום בע״מ", agency_id: null }],
  };
  const calls: Array<unknown> = [];
  const toasts: Array<string> = [];
  const initial = JSON.stringify(tables);
  return { tables, calls, toasts, initial };
}

export const fixture = createFixture();

/** Calls that write or call a function, without the read queries. */
export function writes() {
  return fixture.calls.filter((call) => {
    const record = call as {
      invoke?: string;
      rpc?: string;
      chain?: Array<[string]>;
    };
    return (
      record.invoke ||
      record.rpc ||
      record.chain?.some(([method]) =>
        ["insert", "update", "delete", "upsert"].includes(method),
      )
    );
  });
}
