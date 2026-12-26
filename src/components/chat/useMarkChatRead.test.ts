import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { useMarkChatRead } from "./useMarkChatRead";

type SentQuery = {
  table: string;
  action: string;
  filters: Array<[string, ...Array<unknown>]>;
};

const backend = vi.hoisted(() => ({
  sent: [] as Array<SentQuery>,
  /** The error every `chat_messages` update answers with. */
  updateError: null as Error | null,
  /** Whether RLS keeps the contact's tag: the delete answers no rows. */
  isTagKept: false,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: { id: "user-1" } } }),
    },
    from: (table: string) => recordedQuery(table),
  },
}));

/** A chainable query that records its table, action and filters when awaited. */
function recordedQuery(table: string) {
  const sent: SentQuery = { table, action: "select", filters: [] };

  /** A filter method that records its arguments. */
  function filter(name: string) {
    return (...args: Array<unknown>) => {
      sent.filters.push([name, ...args]);
      return query;
    };
  }

  /** A method that sets what the query does. */
  function action(name: string) {
    return () => {
      sent.action = name;
      return query;
    };
  }

  const query = {
    select: () => query,
    update: action("update"),
    delete: action("delete"),
    eq: filter("eq"),
    is: filter("is"),
    in: filter("in"),
    limit: () => query,
    or: filter("or"),
    maybeSingle: () => query,
    then: <T>(resolve: (result: unknown) => T) => {
      backend.sent.push(sent);
      return Promise.resolve({
        data: answerOf(sent),
        error: table === "chat_messages" ? backend.updateError : null,
      }).then(resolve);
    },
  };
  return query;
}

/** The rows a query answers with. */
function answerOf({ table, action }: SentQuery) {
  if (table === "chat_tags") {
    return { id: "unread-tag" };
  }
  if (table === "chat_contact_tags") {
    return (action === "delete") === backend.isTagKept ? [] : [{ id: "link" }];
  }
  return null;
}

const clientChat = {
  contactId: "client-1",
  contactType: "client" as const,
  senderPhone: "0507677613",
  threadPhone: "0507677613",
  messagesTenantId: "tenant-1",
  tenantId: "tenant-1",
};

/** An inbound message nobody read yet. */
function unreadMessage(id: string, senderPhone = "972507677613") {
  return {
    id,
    direction: "inbound",
    read_at: null,
    sender_phone: senderPhone,
  };
}

/** The same message once the mark reached it. */
function readMessage(id: string) {
  return { ...unreadMessage(id), read_at: "2026-12-23T07:00:00Z" };
}

/** Mounts the hook on a chat with its own query cache. */
function openChat(chat: Parameters<typeof useMarkChatRead>[0] = clientChat) {
  const { wrapper } = createTestQueryHarness();
  return renderHook((props) => useMarkChatRead(props), {
    wrapper,
    initialProps: chat,
  });
}

/** The updates sent to `chat_messages` so far. */
function messageUpdates() {
  return backend.sent.filter((query) => query.table === "chat_messages");
}

/** The removals of a contact's tag sent so far. */
function tagRemovals() {
  return backend.sent.filter(
    (query) => query.table === "chat_contact_tags" && query.action === "delete",
  );
}

/** Lets a mark that should not have been sent reach the fake database. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

beforeEach(() => {
  backend.sent = [];
  backend.updateError = null;
  backend.isTagKept = false;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useMarkChatRead", () => {
  it("marks by contact and by exact phone in separate updates, each inside the tenant", async () => {
    const { result } = openChat();

    result.current([
      unreadMessage("m2"),
      unreadMessage("m1", "00972507677613"),
      unreadMessage("m0", "972521111111"),
    ]);

    await waitFor(() => expect(messageUpdates()).toHaveLength(2));
    const [byContact, byPhone] = messageUpdates();
    for (const update of [byContact, byPhone]) {
      expect(update.action).toBe("update");
      expect(update.filters).toEqual(
        expect.arrayContaining([
          ["eq", "tenant_id", "tenant-1"],
          ["eq", "direction", "inbound"],
          ["is", "read_at", null],
        ]),
      );
      expect(update.filters.some(([name]) => name === "or")).toBe(false);
    }
    expect(byContact.filters).toContainEqual(["eq", "client_id", "client-1"]);
    const phones = byPhone.filters.find(([name]) => name === "in")?.[2];
    expect(phones).toEqual(
      expect.arrayContaining(["0507677613", "972507677613", "00972507677613"]),
    );
    expect(phones).not.toContain("972521111111");
  });

  it("does not repeat a failed mark on the next loads, and tries again on a new message", async () => {
    backend.updateError = new Error("canceling statement due to timeout");
    const { result } = openChat();

    result.current([unreadMessage("m1")]);
    await waitFor(() => expect(console.error).toHaveBeenCalled());
    result.current([unreadMessage("m1")]);
    result.current([unreadMessage("m1")]);
    await settle();
    expect(messageUpdates()).toHaveLength(1);

    backend.updateError = null;
    result.current([unreadMessage("m2"), unreadMessage("m1")]);
    await waitFor(() => expect(messageUpdates()).toHaveLength(3));
  });

  it("marks another chat after a failure", async () => {
    backend.updateError = new Error("canceling statement due to timeout");
    const { result, rerender } = openChat();
    result.current([]);
    await waitFor(() => expect(console.error).toHaveBeenCalled());

    backend.updateError = null;
    rerender({ ...clientChat, contactId: "client-2" });
    result.current([]);

    await waitFor(() => expect(messageUpdates()).toHaveLength(3));
    expect(messageUpdates()[1].filters).toContainEqual([
      "eq",
      "client_id",
      "client-2",
    ]);
  });

  it("tries again on coming back to a chat, even if the other one loaded nothing", async () => {
    backend.updateError = new Error("canceling statement due to timeout");
    const { result, rerender } = openChat();
    result.current([unreadMessage("m1")]);
    await waitFor(() => expect(console.error).toHaveBeenCalled());

    backend.updateError = null;
    rerender({ ...clientChat, contactId: "client-2" });
    rerender(clientChat);
    result.current([unreadMessage("m1")]);

    await waitFor(() => expect(messageUpdates()).toHaveLength(3));
  });

  it("takes the unread tag off again on a later load, since the tag can land after the message", async () => {
    const { result } = openChat();

    result.current([unreadMessage("m1")]);
    await waitFor(() => expect(tagRemovals()).toHaveLength(1));
    await settle();
    result.current([]);

    await waitFor(() => expect(tagRemovals()).toHaveLength(2));
    expect(tagRemovals()[1].filters).toEqual([
      ["eq", "tenant_id", "tenant-1"],
      ["eq", "tag_id", "unread-tag"],
      ["eq", "client_id", "client-1"],
    ]);
  });

  it("reports a tag RLS kept once, without repeating the mark", async () => {
    backend.isTagKept = true;
    const { result } = openChat();

    result.current([unreadMessage("m1")]);
    await waitFor(() => expect(console.error).toHaveBeenCalledTimes(1));
    result.current([readMessage("m1")]);
    await settle();

    expect(tagRemovals()).toHaveLength(1);
    expect(messageUpdates()).toHaveLength(2);
  });

  it("marks a group by its id alone and an unlinked chat by its phone alone", async () => {
    const group = openChat({
      ...clientChat,
      contactId: "group-1",
      contactType: "group",
    });
    group.result.current([unreadMessage("m1")]);
    await waitFor(() => expect(messageUpdates()).toHaveLength(1));
    await settle();
    expect(messageUpdates()).toHaveLength(1);
    expect(messageUpdates()[0].filters).toContainEqual([
      "eq",
      "group_id",
      "group-1",
    ]);

    backend.sent = [];
    const unlinked = openChat({
      ...clientChat,
      contactId: "972507677613",
      contactType: "unknown",
    });
    unlinked.result.current([unreadMessage("m1")]);
    await waitFor(() => expect(messageUpdates()).toHaveLength(1));
    await settle();
    expect(messageUpdates()).toHaveLength(1);
    expect(messageUpdates()[0].filters.some(([name]) => name === "in")).toBe(
      true,
    );
  });
});
