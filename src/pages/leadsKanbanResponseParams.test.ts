import { describe, expect, test } from "vitest";
import {
  kanbanHiddenResponseStatuses,
  kanbanResponseRpcParams,
  kanbanResponseStatuses,
} from "./leadsKanbanResponseParams";

describe("kanban response-status arguments", () => {
  test("show filters include on the server, except no status", () => {
    expect(kanbanResponseStatuses(["not_relevant"], "show")).toStrictEqual([
      "not_relevant",
    ]);
    expect(kanbanResponseStatuses(["not_relevant"], "hide")).toBe(null);
    expect(kanbanResponseStatuses(["none"], "show")).toBe(null);
  });

  test("hide filters exclude on the server, except no status", () => {
    expect(
      kanbanHiddenResponseStatuses(["not_relevant"], "hide"),
    ).toStrictEqual(["not_relevant"]);
    expect(kanbanHiddenResponseStatuses(["not_relevant"], "show")).toBe(null);
    expect(kanbanHiddenResponseStatuses(["none"], "hide")).toBe(null);
  });

  test("the RPC gets one of the two arguments", () => {
    expect(kanbanResponseRpcParams(["not_relevant"], "hide")).toStrictEqual({
      p_response_statuses: undefined,
      p_hide_response_statuses: ["not_relevant"],
    });
  });
});
