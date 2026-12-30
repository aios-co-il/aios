import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { OrgClaudeReplaceWarning } from "./OrgClaudeReplaceWarning";
import type { OrgClaudeDraft } from "./useOrgClaude";

const state = vi.hoisted(() => ({
  connections: [] as Array<Record<string, unknown>>,
  members: [] as Array<Record<string, unknown>>,
  answered: 0,
}));

vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "me" }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async (name: string) => {
      state.answered += 1;
      return {
        data:
          name === "tenant_claude_connections"
            ? state.connections
            : state.members,
        error: null,
      };
    },
  },
}));

const FELIX = { userId: "felix", name: "פליקס", memberPhone: null };

function show(draft: Partial<OrgClaudeDraft>) {
  render(
    withTestQuery(
      <OrgClaudeReplaceWarning
        tenantId="tenant-a"
        draft={{
          lineId: null,
          fireUrl: "",
          fireToken: "",
          wakeWord: "קלוד",
          access: {},
          owner: FELIX,
          ...draft,
        }}
      />,
    ),
  );
}

async function expectNoWarning() {
  await waitFor(() => expect(state.answered).toBe(2));
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(screen.queryByRole("status")).toBeNull();
}

beforeEach(() => {
  state.answered = 0;
  state.members = [];
  state.connections = [
    {
      link_id: "link-1",
      user_id: "felix",
      integration_id: null,
      wake_word: "קלוד",
      allowed_phones: [],
      active: true,
    },
  ];
});

describe("OrgClaudeReplaceWarning", () => {
  it("names the member whose connection is replaced, also one without phones", async () => {
    show({});
    expect(await screen.findByRole("status")).toHaveTextContent(
      "כבר יש חיבור שמור על שם פליקס",
    );
  });

  it("warns when a line takes over from the every-line connection", async () => {
    show({ lineId: "line-1" });
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });

  it("says nothing on another line with another word", async () => {
    show({ lineId: "line-1", wakeWord: "זומי" });
    await expectNoWarning();
  });

  it("says nothing for a member who has no connection", async () => {
    show({ owner: null });
    await expectNoWarning();
  });

  it("warns for a connection that was switched off and is still saved", async () => {
    state.connections[0].active = false;
    show({});
    expect(await screen.findByRole("status")).toHaveTextContent(
      "כבר יש חיבור שמור",
    );
  });

  it("warns for a connected member who is not an admin", async () => {
    state.connections = [];
    state.members = [{ user_id: "felix", connected: true }];
    show({});
    expect(await screen.findByRole("status")).toHaveTextContent(
      "אם הוא על אותו קו",
    );
  });
});
