import { describe, expect, it, vi } from "vitest";
import { readMemoryMetadata } from "./memoryMetadata";

describe("memory metadata boundary", () => {
  it("preserves known text, numeric, boolean, list and participant fields", () => {
    const metadata = {
      source: "carmen_learn",
      session_id: "session",
      tools_used: ["search"],
      active: true,
      access_count: 3,
      participants: {
        phone: null,
        caller_phone: "123",
        sender_name: "Sender",
        chat_id: "chat",
        extra: "ignored",
      },
    };

    expect(readMemoryMetadata(metadata)).toEqual({
      ...metadata,
      participants: {
        phone: null,
        caller_phone: "123",
        sender_name: "Sender",
        chat_id: "chat",
      },
    });
  });

  it("rejects malformed fields without discarding valid siblings or logging contents", () => {
    const warning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);

    const parsed = readMemoryMetadata({
      source: { secret: "private" },
      key: "kept",
      access_count: "three",
    });

    expect(parsed.key).toBe("kept");
    expect(parsed.source).toBeUndefined();
    expect(parsed.access_count).toBeUndefined();
    expect(warning).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warning.mock.calls)).not.toContain("private");
    warning.mockRestore();
  });

  it.each([{ task_status: "open" }, { table_name: "clients" }])(
    "preserves metadata emitted by existing pointer writers: %j",
    (metadata) => {
      expect(
        readMemoryMetadata({ ...metadata, unknown_field: "ignored" }),
      ).toEqual(metadata);
    },
  );
});
