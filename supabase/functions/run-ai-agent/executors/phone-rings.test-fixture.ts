import { executorClient } from "./executor-client.test-fixture.ts";

export const USER = "22222222-2222-4222-8222-222222222222";
export const RING = "33333333-3333-4333-8333-333333333333";
export const TASK = "44444444-4444-4444-8444-444444444444";
export const NOW = new Date("2027-01-04T08:00:00Z");
export const MEMBER = { actorUserId: USER, callerCampaignerId: "camp1" };

export const PHONE = {
  app: "zumi",
  app_version: "0.9.62",
  calendar_allowed: true,
  sounds_allowed: true,
  synced_at: "2027-01-04T07:58:00Z",
};

export type Ring = { text: string; task_id?: string | null; rings_at: string };

/** PostgREST answers for one call: the state before and after, the task search, and the save. */
export function ringClient(
  answer: {
    phones?: Array<unknown>;
    ring?: Ring;
    tasks?: Array<unknown>;
    updated?: Array<unknown>;
  },
  caller: Parameters<typeof executorClient>[2] = MEMBER,
) {
  return executorClient(
    (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname.endsWith("/phone_ring_state")) {
        const ring = answer.ring && {
          id: RING,
          task_id: null,
          sound: "irish_dance",
          ...answer.ring,
        };
        return {
          reminders: ring ? [ring] : [],
          rules: [],
          phones: answer.phones ?? [PHONE],
        };
      }
      if (pathname.endsWith("/tasks")) {
        return answer.tasks ?? [];
      }
      return request.method === "POST" ? { id: RING } : (answer.updated ?? []);
    },
    200,
    caller,
  );
}

export function callsTo(fixture: ReturnType<typeof ringClient>, table: string) {
  return fixture.calls.filter((call) =>
    new URL(call.url).pathname.endsWith(`/${table}`),
  );
}
