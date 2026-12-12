/**
 * A recording fake for the Facebook delivery-mode section: the integration
 * settings and facebook-subscribe-page answer from `world`, and every read,
 * update, call, toast and copy is written to `log`. The time zone is pinned
 * so dates render the same everywhere.
 */
import { vi } from "vitest";

process.env.TZ = "Asia/Jerusalem";

const state = vi.hoisted(() => ({
  log: [] as Array<unknown>,
  world: {
    reads: [] as Array<unknown>,
    replies: [] as Array<unknown>,
  },
}));
export const { log, world } = state;

function read(): unknown {
  return state.world.reads.length > 1
    ? state.world.reads.shift()
    : state.world.reads[0];
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: (cols: string) => ({
        eq: (col: string, value: unknown) => ({
          maybeSingle: async () => {
            log.push(["read", table, cols, col, value]);
            return { data: read(), error: null };
          },
        }),
      }),
      update: (row: unknown) => ({
        eq: async (col: string, value: unknown) => {
          log.push(["update", table, row, col, value]);
          return { error: null };
        },
      }),
    }),
    functions: {
      invoke: async (name: string, opts: unknown) => {
        log.push(["invoke", name, opts]);
        const reply = state.world.replies.shift() ?? {
          data: null,
          error: null,
        };
        if (reply === "throw") {
          throw new Error("network down");
        }
        if (reply === "throw-empty") {
          throw new Error("");
        }
        return reply;
      },
    },
  },
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (t: unknown) => log.push(["toast", t]) }),
}));
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (...args: Array<unknown>) => {
    log.push(["copy", ...args]);
  },
}));

/** Reset the world for one scenario. */
export function resetWorld(): void {
  log.length = 0;
  world.reads = [];
  world.replies = [];
}
