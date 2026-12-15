import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createTestQueryHarness } from "@/test/withTestQuery";

import { EnrollLeadsButton } from "./EnrollLeadsButton";

let savedStage = "meeting_scheduled";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const builder = {
        select: () => builder,
        eq: () => builder,
        then: (resolve: (value: unknown) => void) =>
          resolve({
            data: [
              {
                configuration: {
                  filter_status: savedStage,
                  filter_status_kind: "pipeline_stage",
                },
              },
            ],
            error: null,
          }),
      };
      return builder;
    },
  },
}));

vi.mock("./EnrollLeadsDialog", () => ({
  EnrollLeadsDialog: ({
    defaultStage,
    onOpenChange,
  }: {
    defaultStage: string | null;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div>
      <span>{`stage:${defaultStage}`}</span>
      <button onClick={() => onOpenChange(false)}>close</button>
    </div>
  ),
}));

describe("EnrollLeadsButton", () => {
  it("reads the saved trigger again on every open", async () => {
    const user = userEvent.setup();
    // The app keeps query results fresh for minutes; a cached stage must not win.
    const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
    queryClient.setDefaultOptions({
      queries: { staleTime: Infinity, gcTime: Infinity },
    });
    render(
      <Wrapper>
        <EnrollLeadsButton automationId="auto-1" />
      </Wrapper>,
    );

    await user.click(screen.getByRole("button", { name: "הכנס לידים לפלואו" }));
    expect(await screen.findByText("stage:meeting_scheduled")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "close" }));
    savedStage = "proposal_sent";
    await user.click(screen.getByRole("button", { name: "הכנס לידים לפלואו" }));

    expect(await screen.findByText("stage:proposal_sent")).toBeTruthy();
  });
});
