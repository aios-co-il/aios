import { vi } from "vitest";
import type { SeoIntakePreview } from "@/lib/seoGeoClientIntake";

/** Every Supabase call, function call and toast the intake dialog makes, with configurable answers. */
export const intake = createIntakeFake();

/** A client with a website, an active WordPress site and no prior briefs. */
export function intakePreview(
  overrides: Partial<SeoIntakePreview> = {},
): SeoIntakePreview {
  return {
    website: "https://acme.example",
    wordpressSites: [
      {
        id: "wp-0",
        site_url: "https://old.example",
        site_name: null,
        is_active: false,
      },
      {
        id: "wp-1",
        site_url: "https://acme.example",
        site_name: "בלוג אקמי",
        is_active: true,
      },
    ],
    priorBriefs: [],
    ahrefsReportCount: 3,
    trackedKeywordCount: 12,
    rankDomains: [],
    ...overrides,
  };
}

/** Build the recording fakes and reset them to a working default. */
function createIntakeFake() {
  const log: Array<unknown> = [];
  const state = {
    stages: [{ id: "stage-seo", stage_type: "target_seo" }] as Array<
      Record<string, unknown>
    >,
    insertError: null as Error | null,
  };
  const fake = {
    log,
    state,
    toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
    fetchSeoIntakePreview: vi.fn(),
    runSeoProjectIntake: vi.fn(),
    invokeEdgeFunction: vi.fn(),
    ensurePipelineForClient: vi.fn(),
    from,
    reset,
  };
  reset();
  return fake;

  /** Restore default answers and clear the log. */
  function reset() {
    log.length = 0;
    state.stages = [{ id: "stage-seo", stage_type: "target_seo" }];
    state.insertError = null;
    for (const mock of [
      fake.toast.success,
      fake.toast.error,
      fake.toast.warning,
    ]) {
      mock.mockReset();
    }
    fake.fetchSeoIntakePreview.mockReset().mockResolvedValue(intakePreview());
    fake.runSeoProjectIntake.mockReset().mockResolvedValue({ ok: true });
    fake.invokeEdgeFunction.mockReset().mockResolvedValue({});
    fake.ensurePipelineForClient
      .mockReset()
      .mockResolvedValue({ id: "pipeline-1" });
  }

  /** A recording query builder. */
  function from(table: string) {
    const ops: Array<unknown> = [];
    log.push({ table, ops });
    const query = {
      select: (columns: string) => (ops.push(["select", columns]), query),
      insert: (row: unknown) => (ops.push(["insert", row]), query),
      delete: () => (ops.push(["delete"]), query),
      eq: (column: string, value: unknown) => (
        ops.push(["eq", column, value]),
        query
      ),
      single: async () =>
        state.insertError
          ? { data: null, error: state.insertError }
          : { data: { id: "item-new" }, error: null },
      then: (resolve: (value: unknown) => unknown) =>
        Promise.resolve(
          table === "marketing_pipeline_stages"
            ? { data: state.stages, error: null }
            : { data: null, error: null },
        ).then(resolve),
    };
    return query;
  }
}
