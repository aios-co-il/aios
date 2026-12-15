import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { SeoProjectIntakeDialog } from "./SeoProjectIntakeDialog";
import { intake, intakePreview } from "./SeoProjectIntakeDialog.test-fixture";

vi.mock("sonner", async () => ({
  toast: (await import("./SeoProjectIntakeDialog.test-fixture")).intake.toast,
}));
vi.mock("@/lib/seoGeoClientIntake", async (original) => {
  const { intake: fake } =
    await import("./SeoProjectIntakeDialog.test-fixture");
  return {
    ...(await original<object>()),
    fetchSeoIntakePreview: fake.fetchSeoIntakePreview,
    runSeoProjectIntake: fake.runSeoProjectIntake,
  };
});
vi.mock("@/lib/edgeFunctionInvoke", async () => ({
  invokeEdgeFunction: (await import("./SeoProjectIntakeDialog.test-fixture"))
    .intake.invokeEdgeFunction,
}));
vi.mock("@/components/marketing/lib/ensurePipeline", async () => ({
  ensurePipelineForClient: (
    await import("./SeoProjectIntakeDialog.test-fixture")
  ).intake.ensurePipelineForClient,
}));
vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    from: (await import("./SeoProjectIntakeDialog.test-fixture")).intake.from,
  },
}));
vi.mock("@/components/marketing/ClientSelector", () => ({
  ClientSelector: ({
    value,
    onChange,
  }: {
    value: string | null;
    onChange: (id: string) => void;
  }) => (
    <button type="button" onClick={() => onChange("client-2")}>
      client {value ?? "none"}
    </button>
  ),
}));

beforeEach(() => {
  intake.reset();
});

/** Render the open dialog and return its onCreated spy. */
function renderDialog(defaultClientId: string | null = "client-1") {
  const onCreated = vi.fn();
  render(
    <SeoProjectIntakeDialog
      open
      onClose={vi.fn()}
      tenantId="tenant-1"
      defaultClientId={defaultClientId}
      onCreated={onCreated}
    />,
  );
  return onCreated;
}

/** Everything the dialog called, for the snapshot. */
function calls(onCreated: ReturnType<typeof vi.fn>) {
  return {
    supabase: intake.log,
    preview: intake.fetchSeoIntakePreview.mock.calls,
    pipeline: intake.ensurePipelineForClient.mock.calls,
    intake: intake.runSeoProjectIntake.mock.calls,
    edge: intake.invokeEdgeFunction.mock.calls,
    toasts: [
      intake.toast.success.mock.calls,
      intake.toast.error.mock.calls,
      intake.toast.warning.mock.calls,
    ],
    created: onCreated.mock.calls,
  };
}

describe("SEO project intake dialog", () => {
  test("Carmen builds a brief from the client's site", async () => {
    const user = userEvent.setup();
    const onCreated = renderDialog();
    expect(await screen.findByText("WordPress: בלוג אקמי")).toBeInTheDocument();
    expect(screen.getByText("Ahrefs: 3 דוחות")).toBeInTheDocument();
    await user.type(
      screen.getByPlaceholderText("לדוגמה: תוכנית SEO רבעון 4"),
      "תוכנית Q4",
    );
    await user.type(
      screen.getByPlaceholderText(/לינק או דגשים/),
      "דגש על שירותים",
    );
    await user.click(
      screen.getByRole("button", { name: "קרמן — צור בריף ופתח מחקר" }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("item-new"));
    expect(calls(onCreated)).toMatchSnapshot();
  });

  test("continues from a prior brief and asks for the plan", async () => {
    intake.fetchSeoIntakePreview.mockResolvedValue(
      intakePreview({
        wordpressSites: [],
        priorBriefs: [
          {
            id: "b1",
            title: "בריף ראשון",
            excerpt: "תקציר",
            updated_at: "2026-10-01",
          },
          { id: "b2", title: null, excerpt: "שני", updated_at: "2026-09-01" },
        ],
      }),
    );
    const user = userEvent.setup();
    const onCreated = renderDialog();
    expect(
      await screen.findByText("WordPress — לא מחובר ללקוח"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /בריף ללא כותרת/ }));
    await user.type(
      screen.getByPlaceholderText("לדוגמה: תוכנית SEO רבעון 4"),
      "המשך",
    );
    await user.click(screen.getByRole("button", { name: "המשך מבריף קיים" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(calls(onCreated)).toMatchSnapshot();
  });

  test("the manual brief needs all five answers and reports a failed plan", async () => {
    intake.runSeoProjectIntake.mockResolvedValue({ plan_error: "אין מפתח" });
    const user = userEvent.setup();
    const onCreated = renderDialog();
    await screen.findByText("WordPress: בלוג אקמי");
    await user.type(
      screen.getByPlaceholderText("לדוגמה: תוכנית SEO רבעון 4"),
      "ידני",
    );
    await user.click(screen.getByRole("button", { name: /בריף ידני/ }));
    const answers = screen.getAllByRole("textbox").slice(2);
    await user.type(answers[0], "עסק");
    await user.click(
      screen.getByRole("button", { name: "שמור בריף ופתח מחקר" }),
    );
    for (const box of answers.slice(1)) {
      await user.type(box, "תשובה");
    }
    await user.click(
      screen.getByRole("button", { name: "שמור בריף ופתח מחקר" }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(calls(onCreated)).toMatchSnapshot();
  });

  test.each([
    [
      "intake",
      () =>
        intake.runSeoProjectIntake.mockRejectedValue(
          new Error("Failed to send a request"),
        ),
    ],
    ["insert", () => (intake.state.insertError = new Error("insert denied"))],
    ["stage", () => (intake.state.stages = [])],
    ["pipeline", () => intake.ensurePipelineForClient.mockResolvedValue(null)],
  ])("a failing %s step rolls back and says why", async (_, fail) => {
    fail();
    const user = userEvent.setup();
    const onCreated = renderDialog();
    await screen.findByText("WordPress: בלוג אקמי");
    await user.type(
      screen.getByPlaceholderText("לדוגמה: תוכנית SEO רבעון 4"),
      "נכשל",
    );
    await user.click(
      screen.getByRole("button", { name: "קרמן — צור בריף ופתח מחקר" }),
    );
    await waitFor(() => expect(intake.toast.error).toHaveBeenCalled());
    expect(calls(onCreated)).toMatchSnapshot();
  });

  test("asks for a website, a client and reports a failed preview", async () => {
    intake.fetchSeoIntakePreview.mockResolvedValueOnce(
      intakePreview({ website: null }),
    );
    const user = userEvent.setup();
    const onCreated = renderDialog(null);
    expect(screen.getByText(/פרויקט SEO דורש לקוח/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "קרמן — צור בריף ופתח מחקר" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "client none" }));
    await screen.findByText("WordPress: בלוג אקמי");
    await user.type(
      screen.getByPlaceholderText("לדוגמה: תוכנית SEO רבעון 4"),
      "בלי אתר",
    );
    await user.click(
      screen.getByRole("button", { name: "קרמן — צור בריף ופתח מחקר" }),
    );
    intake.fetchSeoIntakePreview.mockRejectedValue(new Error("preview down"));
    await user.click(screen.getByRole("button", { name: "client client-2" }));
    await waitFor(() => expect(intake.toast.error).toHaveBeenCalledTimes(1));
    expect(calls(onCreated)).toMatchSnapshot();
  });
});
