import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { withTestQuery } from "@/test/withTestQuery";

import { EntryCount } from "./EntryCount";

const request = vi.hoisted(() => ({
  eq: vi.fn(),
  or: vi.fn(),
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: request.eq.mockReturnValue({ or: request.or }),
      }),
    }),
  },
}));

describe("EntryCount", () => {
  beforeEach(() => {
    request.or.mockResolvedValue({
      data: [
        { id: "used", automation_logs: [{ count: 1012 }] },
        { id: "unused", automation_logs: [{ count: 0 }] },
      ],
      error: null,
    });
  });

  it("shows the automation's own count, zero included", async () => {
    render(
      withTestQuery(
        <>
          <EntryCount automationId="used" />
          <EntryCount automationId="unused" />
        </>,
      ),
    );

    expect(await screen.findByText("כניסות: 1,012")).toBeInTheDocument();
    expect(screen.getByText("כניסות: 0")).toBeInTheDocument();
  });

  it("counts the org's runs without skipped, test and resumed ones", async () => {
    render(withTestQuery(<EntryCount automationId="used" />));

    await screen.findByText("כניסות: 1,012");
    expect(request.eq).toHaveBeenCalledWith("tenant_id", "t1");
    const [filter, options] = request.or.mock.calls[0];
    expect(options).toEqual({ referencedTable: "automation_logs" });
    expect(filter).toContain('error_message.not.like."דולג: *"');
    expect(filter).toContain("payload->>test.neq.true");
    expect(filter).toContain("response->>resumed.neq.true");
  });

  it("shows nothing for an automation shared from another org", async () => {
    const { container } = render(
      withTestQuery(<EntryCount automationId="shared" />),
    );

    await waitFor(() => expect(request.or).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
