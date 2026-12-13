import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import type { SharedMeetingTask } from "../_shared/meeting-summary/share-types.ts";
import { handleSharedSummary, type ShareSource } from "./handler.ts";

const TOKEN = "a".repeat(48);
const TASK_ID = "6f1c2a4e-1b7d-4c55-9a51-0f4b8e2d7c10";
const URL_BASE = "https://example.invalid/public-meeting-summary";

/** A source with one share whose meeting has one open task. */
function oneShare(): ShareSource & { tasksList: Array<SharedMeetingTask> } {
  const tasksList: Array<SharedMeetingTask> = [
    {
      id: TASK_ID,
      title: "לשלוח הצעה",
      owner: "דני",
      due_date: null,
      due_text: null,
      source: "summary",
      done: false,
    },
  ];

  return {
    tasksList,
    findShare: (token) =>
      Promise.resolve(
        token === TOKEN
          ? { tenantId: "t1", recordingId: "r1", includeTranscript: false }
          : null,
      ),
    summary: () =>
      Promise.resolve({
        meeting_topic: "פגישת היכרות",
        start_time: null,
        client_name: "לקוח",
        summary_short: "• קצר",
        summary_md: "## מלא",
        transcript: null,
      }),
    tasks: () => Promise.resolve([...tasksList]),
    addTask(_share, task) {
      if (task.title === "limit") {
        return Promise.resolve("limited" as const);
      }
      tasksList.push({
        ...task,
        id: "new",
        due_text: null,
        source: "link",
        done: false,
      });
      return Promise.resolve("added" as const);
    },
    setDone(_share, taskId, done) {
      const task = tasksList.find((t) => t.id === taskId);
      if (task) {
        task.done = done;
      }
      return Promise.resolve(Boolean(task));
    },
  };
}

function post(body: unknown): Request {
  return new Request(URL_BASE, { method: "POST", body: JSON.stringify(body) });
}

describe("public-meeting-summary", () => {
  it("answers both summaries and the tasks for a valid token", async () => {
    const res = await handleSharedSummary(
      new Request(`${URL_BASE}?token=${TOKEN}`),
      oneShare(),
    );
    const body = await res.json();

    assertEquals(res.status, 200);
    assertEquals(body.summary_short, "• קצר");
    assertEquals(body.tasks.length, 1);
  });

  it("answers the same 404 for a malformed and an unknown token", async () => {
    const malformed = await handleSharedSummary(
      new Request(`${URL_BASE}?token=abc`),
      oneShare(),
    );
    const unknown = await handleSharedSummary(
      new Request(`${URL_BASE}?token=${"b".repeat(48)}`),
      oneShare(),
    );

    assertEquals([malformed.status, unknown.status], [404, 404]);
  });

  it("adds a task and marks one done through the link", async () => {
    const source = oneShare();

    const added = await handleSharedSummary(
      post({ token: TOKEN, action: "add_task", title: "לבדוק מלאי" }),
      source,
    );
    const done = await handleSharedSummary(
      post({ token: TOKEN, action: "set_done", task_id: TASK_ID, done: true }),
      source,
    );

    assertEquals(added.status, 200);
    assertEquals(
      (await done.json()).tasks.map((t: SharedMeetingTask) => t.done),
      [true, false],
    );
  });

  it("answers 429 when the database refuses a task over the limit", async () => {
    const res = await handleSharedSummary(
      post({ token: TOKEN, action: "add_task", title: "limit" }),
      oneShare(),
    );

    assertEquals(res.status, 429);
  });

  it("refuses an empty title and an unknown task", async () => {
    const source = oneShare();

    const empty = await handleSharedSummary(
      post({ token: TOKEN, action: "add_task", title: "  " }),
      source,
    );
    const missing = await handleSharedSummary(
      post({
        token: TOKEN,
        action: "set_done",
        task_id: "0b6f7f0e-3a43-4a43-8f3e-6c1f4f2b9d21",
        done: true,
      }),
      source,
    );

    assertEquals([empty.status, missing.status], [400, 404]);
  });
});
