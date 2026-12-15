/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import {
  button,
  choose,
  clickEl,
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { LinkTableToClientDialog } from "./LinkTableToClientDialog";
import {
  fakeFrom,
  fakeInvoke,
  lc,
  makeLinkCase,
  rec,
} from "./link-client/linkClientCases.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => fakeFrom(t),
    functions: { invoke: (n: string, o: unknown) => fakeInvoke(n, o) },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

/** Holds the open state the way a parent page does. */
function Controlled() {
  const [open, setOpen] = useState(true);
  return (
    <LinkTableToClientDialog
      tableId="tbl-1"
      tenantId={lc.c.tenantId}
      currentClientId={lc.c.currentClientId}
      open={open}
      onOpenChange={(o) => {
        rec("onOpenChange", o);
        setOpen(o);
      }}
    />
  );
}

/** Runs one seeded flow and returns its digest. */
async function digestOf(seed: number): Promise<string> {
  cleanup();
  lc.c = makeLinkCase(seed);
  lc.log = [];
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(
    async (f: any) => void rec("invalidate", f),
  );
  const user = userEvent.setup();
  render(
    <Wrapper>
      {lc.c.controlled ? (
        <Controlled />
      ) : (
        <LinkTableToClientDialog
          tableId="tbl-1"
          tenantId={lc.c.tenantId}
          currentClientId={lc.c.currentClientId}
          trigger={<span>trigger</span>}
        />
      )}
    </Wrapper>,
  );
  await settle();
  const shots = [html()];
  const input = screen.queryByPlaceholderText("הקלד שם לקוח...");
  if (input && lc.c.search) {
    await user.type(input, lc.c.search);
    await settle();
    await choose(user, 0, 0);
    shots.push(html());
  }
  if (lc.c.pick !== null) {
    await choose(user, 0, lc.c.pick);
    shots.push(html());
  }
  const names: Record<string, RegExp> = {
    link: /שייך ללקוח/,
    unlink: /בטל שיוך/,
    cancel: /^ביטול$/,
  };
  if (lc.c.end) {
    await clickEl(user, button(names[lc.c.end]));
  }
  await settle();
  shots.push(html());
  const state = JSON.stringify({ shots, log: lc.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("LinkTableToClientDialog characterization", () => {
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
