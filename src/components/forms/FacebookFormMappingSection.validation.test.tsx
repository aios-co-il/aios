import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { FacebookFormMappingSection } from "./FacebookFormMappingSection";
import { makeMappingCase } from "./facebook-form-mapping/formMappingCases.test-fixture";
import {
  fakeFrom,
  fakeInvoke,
  fm,
} from "./facebook-form-mapping/formMappingDb.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
    functions: {
      invoke: (name: string, options: unknown) => fakeInvoke(name, options),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

stubRadixPointer();

const props = {
  tenantId: "tenant-1",
  integrationId: "int-1",
  accessToken: "token",
  agencies: [],
  salesPeople: [],
  tags: [],
};

beforeEach(() => {
  fm.c = {
    ...makeMappingCase(1),
    props,
    sourceKey: "server-key",
    updateError: false,
    settings: { page_id: "p1", form_mappings: {} },
    pages: {
      data: { pages: [{ id: "p1", name: "Page", access_token: "page-token" }] },
      error: null,
    },
    forms: [],
  };
  fm.log = [];
});

describe("Facebook mapping boundary regressions", () => {
  it("lets the operator remove a saved scalar mapping that intake can still enumerate", async () => {
    fm.c.settings.form_mappings = { legacy: "active" };
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(withTestQuery(<FacebookFormMappingSection {...props} />));

    expect(await screen.findByText("טופס legacy")).toBeVisible();
    await user.click(screen.getByTitle("הסר טופס"));

    await waitFor(() =>
      expect(
        fm.log.some(
          (entry) =>
            entry.includes('"form_mappings":{}') && entry.includes('"update"'),
        ),
      ).toBe(true),
    );
  });

  it("keeps usable forms and fields selectable alongside malformed siblings", async () => {
    fm.c.forms = [
      {
        id: "good",
        name: "Usable",
        status: "ACTIVE",
        fields: [null, { key: "email", label: "Email", type: "EMAIL" }],
      },
      { id: "partial", name: "Missing status", fields: [] },
      { id: 123, name: "Invalid identity", fields: [] },
    ];
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(withTestQuery(<FacebookFormMappingSection {...props} />));
    await waitFor(() =>
      expect(screen.getAllByRole("combobox")).toHaveLength(2),
    );

    await user.click(screen.getAllByRole("combobox")[1]);

    expect(
      await screen.findByRole("option", { name: "Usable (ACTIVE)" }),
    ).toBeVisible();
    expect(
      screen.getByRole("option", { name: "Missing status ()" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("option", { name: /Invalid identity/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Usable (ACTIVE)" }));
    expect(await screen.findByText("Email")).toBeVisible();
  });
});
