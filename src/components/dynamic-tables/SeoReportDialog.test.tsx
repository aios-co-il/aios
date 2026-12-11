import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import {
  builder,
  clone,
  fx,
  rec,
  recDistinct,
} from "./seo-report/seoReportFakeDb.test-fixture";
import { driveSeoReportDialog } from "./seo-report/seoReportDriver.test-fixture";
import { SeoReportDialog } from "./SeoReportDialog";

/* eslint-disable @typescript-eslint/no-explicit-any -- fake Supabase answers */
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => builder(t),
    functions: {
      invoke: async (name: string, opts: any) => {
        rec("invoke:" + name, opts?.body);
        if (name === "list-ahrefs-projects") {
          return { data: { projects: clone(fx.S.projects) }, error: null };
        }
        if (name === "fetch-ahrefs-snapshot") {
          if (fx.S.snapMode === 1) {
            throw new Error("snapfail");
          }
          return fx.S.snapMode === 2
            ? { data: null, error: { message: "e" } }
            : { data: {}, error: null };
        }
        return fx.S.crmError
          ? { data: null, error: { message: "crm boom" } }
          : { data: {}, error: null };
      },
    },
  },
}));
vi.mock("@/contexts/TenantContext", () => ({
  useTenant: () => ({
    currentTenantId: fx.S.tenantId,
    currentTenant: fx.S.slug ? { slug: fx.S.slug } : null,
  }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (x: unknown) => rec("toast", x) }),
}));
vi.mock("@/hooks/useUserIntegrations", () => ({
  useUserIntegrations: (ids: unknown, type: string, opts: any) => {
    recDistinct("uui", [ids, type, opts]);
    return {
      data: opts?.enabled === false ? undefined : fx.S.integrations[type],
    };
  },
}));
vi.mock("@/hooks/useSeoScope", () => ({
  useSeoScope: (cid: string | undefined) => {
    recDistinct("scope", cid ?? null);
    return { data: cid ? fx.S.scope[cid] : undefined };
  },
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => (p: string) => rec("navigate", p),
}));
vi.mock("@/lib/reportQueryCache", () => ({
  invalidateClientCrmTablesQueries: (_qc: unknown, t: unknown, c: unknown) =>
    rec("invalClient", [t, c]),
}));

stubRadixPointer();

describe("SeoReportDialog characterization", () => {
  it("keeps its screens and calls over seeded client flows", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1765450000000);
    const digests: Array<string> = [];
    for (let seed = 0; seed < 40; seed++) {
      const { snaps, log } = await driveSeoReportDialog(SeoReportDialog, seed);
      const ordered = Object.keys(log)
        .sort()
        .map((k) => [k, log[k]]);
      const hash = createHash("sha256")
        .update(JSON.stringify({ snaps, ordered }))
        .digest("hex")
        .slice(0, 16);
      digests.push(`${seed}:${hash}`);
    }
    expect(digests).toMatchSnapshot();
  }, 300000);
});
