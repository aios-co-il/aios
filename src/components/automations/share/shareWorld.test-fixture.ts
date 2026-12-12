/**
 * A recording fake for the share dialog: the user's tenants, the existing
 * shares, the session and clone-automation-to-tenant answer from `world`,
 * and every call (plus each toast) is written to `log`.
 */
import { vi } from "vitest";

const state = vi.hoisted(() => ({
  log: [] as Array<unknown>,
  world: {
    tenants: [] as Array<unknown> | undefined,
    tenantsLoading: false,
    shares: { data: [] as unknown, error: null as unknown },
    token: "tok" as string | null,
    replies: [] as Array<unknown>,
  },
}));
export const { log, world } = state;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => {
        log.push(["getSession"]);
        const token = state.world.token;
        return { data: { session: token ? { access_token: token } : null } };
      },
    },
    from: (table: string) => ({
      select: (cols: string) => ({
        eq: async (col: string, value: unknown) => {
          log.push(["from", table, cols, col, value]);
          return state.world.shares;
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
        return reply;
      },
    },
  },
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (t: unknown) => log.push(["toast", t]) }),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "src" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "user-1" }),
}));
vi.mock("@/hooks/useUserTenants", () => ({
  useUserTenants: (userId: string) => {
    log.push(["useUserTenants", userId]);
    return {
      userTenants: state.world.tenants,
      isLoading: state.world.tenantsLoading,
    };
  },
}));

/** Reset the world for one scenario. */
export function resetWorld(): void {
  log.length = 0;
  world.tenants = [];
  world.tenantsLoading = false;
  world.shares = { data: [], error: null };
  world.token = "tok";
  world.replies = [];
}
