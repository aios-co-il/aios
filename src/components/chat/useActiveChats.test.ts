import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatConnection } from "@/hooks/useChatConnections";
import { createTestQueryHarness } from "@/test/withTestQuery";
import type { ChatFilter } from "./ChatConnectionSelector";
import { useActiveChats } from "./useActiveChats";

const backend = vi.hoisted(() => ({
  rpc: vi.fn(),
  connections: { data: undefined, isLoading: true } as {
    data: Array<ChatConnection> | undefined;
    isLoading: boolean;
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: backend.rpc },
}));

vi.mock("@/hooks/useChatConnections", () => ({
  useChatConnections: () => backend.connections,
}));

const ALL: ChatFilter = { kind: "all" };

/** A line of the given owner. */
function line(
  id: string,
  userId: string | null,
  provider: ChatConnection["active_chat_provider"] = "green_api",
): ChatConnection {
  return {
    id,
    integration_type: provider,
    user_id: userId,
    display_name: id,
    is_own: userId === "me",
    shared_by_name: null,
    active_chat_provider: provider,
    platform: "whatsapp",
  };
}

/** Mounts the hook with its own query cache. */
function openList(chatFilter = ALL, isSearching = false) {
  const { wrapper } = createTestQueryHarness();
  return renderHook((props) => useActiveChats(props), {
    wrapper,
    initialProps: { tenantId: "tenant-1", chatFilter, isSearching },
  });
}

/** The arguments of each `get_chat_contacts` call so far. */
function contactCalls() {
  return backend.rpc.mock.calls.map(([, args]) => args);
}

beforeEach(() => {
  backend.connections = { data: undefined, isLoading: true };
  backend.rpc.mockReset().mockResolvedValue({
    data: [{ contact_id: "lead-1", contact_type: "lead", unread_count: 2 }],
    error: null,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useActiveChats", () => {
  it("reads the list once, after the lines have loaded", async () => {
    const { result, rerender } = openList();

    expect(result.current.isLoading).toBe(true);
    expect(contactCalls()).toEqual([]);

    backend.connections = {
      data: [line("a", "me"), line("b", "me"), line("c", "colleague")],
      isLoading: false,
    };
    rerender({ tenantId: "tenant-1", chatFilter: ALL, isSearching: false });
    await waitFor(() => expect(result.current.activeChats).toHaveLength(1));

    expect(result.current.isLoading).toBe(false);
    expect(contactCalls()).toEqual([
      {
        p_tenant_id: "tenant-1",
        p_connection_user_ids: ["me", "colleague"],
        p_provider: null,
      },
    ]);
  });

  it("asks for the caller's own chats when no line has an owner", async () => {
    backend.connections = { data: [line("a", null)], isLoading: false };

    openList();

    await waitFor(() =>
      expect(contactCalls()).toEqual([
        {
          p_tenant_id: "tenant-1",
          p_connection_user_ids: null,
          p_provider: null,
        },
      ]),
    );
  });

  it("narrows to the owner and provider of a chosen line", async () => {
    backend.connections = {
      data: [line("a", "me"), line("b", "colleague", "manus_wa")],
      isLoading: false,
    };

    openList({ kind: "connection", integrationId: "b" });

    await waitFor(() =>
      expect(contactCalls()).toEqual([
        {
          p_tenant_id: "tenant-1",
          p_connection_user_ids: ["colleague"],
          p_provider: "manus_wa",
        },
      ]),
    );
  });

  it("reads nothing while searching", () => {
    backend.connections = { data: [line("a", "me")], isLoading: false };

    const { result } = openList(ALL, true);

    expect(result.current.isLoading).toBe(false);
    expect(contactCalls()).toEqual([]);
  });

  it("logs a failed read and shows no list", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue(undefined);
    const failure = new Error("canceling statement due to statement timeout");
    backend.connections = { data: [line("a", "me")], isLoading: false };
    backend.rpc.mockResolvedValue({ data: null, error: failure });

    const { result } = openList();

    await waitFor(() =>
      expect(logged).toHaveBeenCalledWith(
        "Error fetching active chats:",
        failure,
      ),
    );
    expect(result.current.activeChats).toBeUndefined();
  });
});
