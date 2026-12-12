/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { useState } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import {
  button,
  clickEl,
  html,
  retype,
  settle,
} from "./edit-client/editClientUi.test-fixture";
import { DuplicateClientDialog } from "./DuplicateClientDialog";
import {
  dc,
  fakeInvoke,
  makeDuplicateCase,
  rec,
} from "./duplicate-client/duplicateCases.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (n: string, o: unknown) => fakeInvoke(n, o) },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: dc.c.tenantId }),
}));

/** Lets the flow reopen the dialog from outside. */
const host: { reopen?: () => void } = {};

/** Holds the open state the way a parent page does. */
function Host() {
  const [open, setOpen] = useState(true);
  host.reopen = () => setOpen(true);
  return (
    <DuplicateClientDialog
      open={open}
      onOpenChange={(o) => {
        rec("onOpenChange", o);
        setOpen(o);
      }}
      client={dc.c.client}
      inline={dc.c.inline}
      onDuplicated={
        dc.c.withCallback ? (id) => rec("onDuplicated", id) : undefined
      }
    />
  );
}

const LABELS: Record<string, string> = {
  contacts: "אנשי קשר נוספים",
  team: "צוות עבודה (קמפיינרים)",
  credentials: "אישורי גישה (סיסמאות/קישורים)",
};

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  dc.c = makeDuplicateCase(seed);
  dc.log = [];
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      <Host />
    </Wrapper>,
  );
  await settle();
  const shots = [html()];
  if (dc.c.name !== null) {
    await retype(user, screen.queryByLabelText("שם הלקוח החדש"), dc.c.name);
  }
  for (const t of dc.c.toggles) {
    await clickEl(user, screen.queryByText(LABELS[t])?.closest("label"));
  }
  shots.push(html());
  if (dc.c.end === "submit") {
    await clickEl(user, button(/שכפל לקוח/));
  } else if (dc.c.end === "cancel") {
    await clickEl(user, button(/^ביטול$/));
  }
  await settle();
  shots.push(html());
  if (dc.c.reopen) {
    act(() => host.reopen?.());
    await settle();
    shots.push(html());
  }
  const state = JSON.stringify({ shots, log: dc.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("DuplicateClientDialog characterization", () => {
  it("keeps the same calls, toasts and DOM for 160 seeded flows", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 160; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    errSpy.mockRestore();
    expect(digests).toMatchSnapshot();
  }, 120_000);
});
