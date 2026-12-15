// Seeded cases for deliver.ts's characterization test: the delivery input
// (task, recipient, assignee, creator and home tenants) drawn from the seed,
// and a fetch that answers the Carmen send.
import type { TaskDelivery } from "./deliver.ts";

export function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

export function delivery(r: () => number): TaskDelivery {
  const notificationType = pick(r, [
    "task_assigned",
    "task_update_added",
    "task_reminder",
    "task_collaborator_added",
    "task_completed",
  ]);
  return {
    requestBody: pick(r, [
      null,
      { data: { update_content: "Call back", updater_name: "Dana" } },
      { data: {} },
    ]),
    notificationType,
    task: {
      id: pick(r, ["task-1", "task-2"]),
      title: pick(r, ["Launch", "Fix form"]),
      priority: pick(r, [3, 8, "9"]),
      notes: pick(r, [undefined, "Bring the deck"]),
      due_date: pick(r, [null, "2026-12-20"]),
      due_time: pick(r, [null, "14:30:00"]),
      created_by: pick(r, ["user-1", null]),
      campaigner_id: pick(r, [null, "camp-2"]),
      sales_person_id: pick(r, [null, "sp-1"]),
    },
    overrideCampaignerId: pick(r, ["", "camp-9"]),
    assignee: {
      client: pick(r, [null, { id: "cl-1", name: "Acme" }]),
      campaigner: pick(r, [
        null,
        { id: "camp-1", tenant_id: "t-c", full_name: "Dana" },
        { id: "camp-3", tenant_id: null, full_name: "" },
      ]),
      salesPerson: pick(r, [null, { tenant_id: "t-s", full_name: "Avi" }]),
    } as TaskDelivery["assignee"],
    creator: {
      homeTenantId: pick(r, [null, "t-h"]),
      name: pick(r, ["Lior", ""]),
    } as TaskDelivery["creator"],
    notifyCreator: r() < 0.3,
    notificationTenantId: pick(r, ["t-1", "t-c"]),
    recipient: {
      id: "r-1",
      full_name: "Noa",
      phone: pick(r, ["050-1234567", "+972501234567"]),
    } as TaskDelivery["recipient"],
  };
}

/** A fetch that logs the send and answers ok, refused or a network error. */
export function fakeFetch(r: () => number, log: Array<unknown>) {
  return (url: string, init: { body: string }) => {
    const outcome = pick(r, [200, 200, 500, "throw"]);
    log.push(["fetch", url, JSON.parse(init.body), outcome]);
    if (outcome === "throw") {
      return Promise.reject(new Error("network down"));
    }
    return Promise.resolve(new Response("x", { status: Number(outcome) }));
  };
}
