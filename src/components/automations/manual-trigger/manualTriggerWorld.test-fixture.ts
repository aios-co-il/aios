/**
 * A recording fake for the manual-trigger dialog: Supabase auth, the
 * flow-steps read and the trigger-automation call answer from `world`, and
 * every call (plus each toast) is written to `log`.
 */
import { vi } from "vitest";

type Reply = { data: unknown; error: unknown } | "throw";
const state = vi.hoisted(() => ({
  log: [] as Array<unknown>,
  world: {
    email: "u@x.co" as string | null,
    getUserThrows: false,
    steps: { data: [] as unknown, error: null as unknown },
    replies: [] as Array<unknown>,
    pending: [] as Array<() => void>,
    hold: false,
  },
}));
export const { log, world } = state;

function nextReply(): Promise<{ data: unknown; error: unknown }> {
  const reply = (world.replies.shift() ?? { data: null, error: null }) as Reply;
  const settle = () =>
    reply === "throw"
      ? Promise.reject(new Error("network down"))
      : Promise.resolve(reply);
  if (!world.hold) {
    return settle();
  }
  return new Promise((resolve, reject) => {
    world.pending.push(() => settle().then(resolve, reject));
  });
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: async () => {
        log.push(["getUser"]);
        if (state.world.getUserThrows) {
          throw new Error("auth gone");
        }
        return {
          data: {
            user: state.world.email ? { email: state.world.email } : null,
          },
        };
      },
    },
    from: (table: string) => ({
      select: (cols: string) => ({
        eq: async (col: string, value: unknown) => {
          log.push(["from", table, cols, col, value]);
          return state.world.steps;
        },
      }),
    }),
    functions: {
      invoke: (name: string, opts: unknown) => {
        log.push(["invoke", name, opts]);
        return nextReply();
      },
    },
  },
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (t: unknown) => log.push(["toast", t]) }),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

/** Reset the world for one scenario. */
export function resetWorld(): void {
  log.length = 0;
  world.email = "u@x.co";
  world.getUserThrows = false;
  world.steps = { data: [], error: null };
  world.replies = [];
  world.pending = [];
  world.hold = false;
}
