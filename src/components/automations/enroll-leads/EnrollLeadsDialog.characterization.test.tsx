/**
 * Characterization of EnrollLeadsDialog: seeded lead lists, response
 * statuses and already-reached leads are rendered, enrolled through both
 * confirm clicks, and the markup and flow calls fold into one digest.
 * Pinned on the single-file dialog before it was split.
 */
import { createHash } from "node:crypto";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { withTestQuery } from "@/test/withTestQuery";

import { EnrollLeadsDialog } from "./EnrollLeadsDialog";
import type { EnrollLead } from "./enrollLeads";

const DIGEST =
  "5dc01ac73b0fdab7aff31af7ded505266618a8622101b889b1dcc21652281444";

const invoke = vi.fn();
const world: {
  leads: Array<EnrollLead>;
  reachedLeadIds: Set<string>;
} = { leads: [], reachedLeadIds: new Set() };

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: Array<unknown>) => invoke(...args) },
  },
}));
vi.mock("@/hooks/useLeadPipelineStages", () => ({
  useLeadPipelineStages: () => ({
    activeStages: [{ stage_key: "proposal_sent", label: "נשלח הסכם" }],
  }),
}));
vi.mock("@/hooks/useLeadStatuses", () => ({
  useLeadStatuses: () => ({
    activeStatuses: [{ status_key: "not_relevant", label: "לא רלוונטי" }],
  }),
}));
vi.mock("./useEnrollCandidates", () => ({
  ENROLL_CANDIDATES_KEY: "enroll-candidates",
  useEnrollCandidates: () => ({ data: world, isLoading: false, error: null }),
}));

function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function seedWorld(r: () => number) {
  const count = Math.floor(r() * 5);
  world.leads = Array.from({ length: count }, (_, i) => ({
    id: `l${i}`,
    tenant_id: "t1",
    status: "proposal_sent",
    response_status: [null, "not_relevant", "new"][Math.floor(r() * 3)],
    contact_name: `ליד ${i}`,
    company_name: "",
    phone: null,
    email: null,
    agency_id: null,
    sales_person_id: null,
  }));
  world.reachedLeadIds = new Set(
    world.leads.filter(() => r() < 0.4).map((l) => l.id),
  );
}

function html() {
  return document.body.innerHTML
    .replace(/radix-(«|:)r\w+(»|:)/g, "radix-id")
    .replace(/(«|:)r\w+(»|:)/g, "rid");
}

describe("EnrollLeadsDialog", () => {
  it("keeps its markup, confirm text and flow calls", async () => {
    const lines: Array<string> = [];
    for (let seed = 0; seed < 60; seed++) {
      const r = rng(seed);
      seedWorld(r);
      invoke.mockReset();
      invoke.mockResolvedValue({
        data: { results: [{ success: r() < 0.7 }] },
        error: null,
      });
      const user = userEvent.setup();
      render(
        withTestQuery(
          <EnrollLeadsDialog
            open
            onOpenChange={vi.fn()}
            automationId="auto-1"
            defaultStage="proposal_sent"
          />,
        ),
      );
      const steps = [html()];
      for (const box of screen.queryAllByRole("checkbox")) {
        if (r() < 0.5) {
          await user.click(box);
        }
      }
      steps.push(html());
      const go = screen.getByRole("button", { name: /^הכנס/ });
      if (!go.hasAttribute("disabled")) {
        await user.click(go);
        steps.push(html());
        await user.click(screen.getByRole("button", { name: "כן, הכנס" }));
        await waitFor(() => screen.getByRole("button", { name: "סגור" }));
        steps.push(html());
      }
      lines.push(JSON.stringify({ steps, calls: invoke.mock.calls }));
      cleanup();
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
