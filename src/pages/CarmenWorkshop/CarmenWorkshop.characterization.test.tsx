import { waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StoryboardGrid } from "@/components/workshop/StoryboardGrid";
import { storyboardScenes } from "@/components/workshop/storyboardScenes";
import { getWorkshopContext } from "@/lib/workshopBridge";
import {
  renderCarmenWorkshopHarness,
  workshopCharacterizationProject,
} from "./CarmenWorkshop.characterization.test-fixture";
import CarmenWorkshop from "../CarmenWorkshop";

const state = vi.hoisted(() => ({
  setOpen: vi.fn(),
  scenes: [] as Array<unknown>,
  items: [] as Array<Record<string, unknown>>,
  clients: [] as Array<Record<string, unknown>>,
}));

function scene(id: string, position: number) {
  return {
    id,
    position,
    title: `סקין ${position}`,
    overlay_text: "",
    voiceover_text: "",
    motion_prompt: "",
    duration_s: 3,
    status: "draft",
    still_asset_id: null,
    clip_asset_id: null,
    clip_stale: false,
    meta: {},
  };
}

vi.mock("@/integrations/supabase/client", () => {
  function valueAt(row: Record<string, unknown>, column: string) {
    return column
      .split("->")
      .reduce<unknown>(
        (value, key) =>
          value && typeof value === "object"
            ? (value as Record<string, unknown>)[key]
            : undefined,
        row,
      );
  }
  function from(table: string) {
    let rows = table === "clients" ? state.clients : state.items;
    const chain: Record<string, unknown> = {};
    for (const name of ["select", "order", "limit", "in"]) {
      chain[name] = () => chain;
    }
    chain.eq = (column: string, value: unknown) => {
      rows = rows.filter((row) => valueAt(row, column) === value);
      return chain;
    };
    chain.neq = (column: string, value: unknown) => {
      rows = rows.filter((row) => valueAt(row, column) !== value);
      return chain;
    };
    chain.not = (column: string, operator: string, value: unknown) => {
      if (operator === "is" && value === null) {
        rows = rows.filter((row) => valueAt(row, column) != null);
      }
      return chain;
    };
    chain.maybeSingle = () =>
      Promise.resolve({ data: rows[0] ?? null, error: null });
    chain.then = (resolve: (value: unknown) => unknown) =>
      resolve({ data: rows, error: null });
    return chain;
  }
  function rpc(name: string, args: { p_tenant_id: string }) {
    return Promise.resolve({
      data:
        name === "workshop_list_projects"
          ? state.items
              .filter((row) => row.tenant_id === args.p_tenant_id)
              .map((row) => {
                const payload = (row.payload ?? {}) as Record<string, unknown>;
                return {
                  ...row,
                  client_name: null,
                  department_hint: payload.department ?? null,
                  has_board: payload.workshop != null,
                  format: payload.format ?? null,
                  workshop_edit: payload.workshop_edit === true,
                };
              })
          : null,
      error: null,
    });
  }
  return { supabase: { from, rpc } };
});
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenant: { id: "t-1" } }),
}));
vi.mock("@/contexts/CommandCenterSidecarContext", () => ({
  useCommandCenterSidecar: () => ({ setOpen: state.setOpen }),
}));
vi.mock("@/components/carmen-command/access", () => ({
  useCommandCenterAccess: () => ({ allowed: true, loading: false }),
}));
vi.mock("@/components/marketing/ClientSelector", () => ({
  ClientSelector: () => null,
}));
vi.mock("@/components/workshop/useWorkshopArtifacts", () => ({
  useWorkshopArtifacts: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/components/workshop/useWorkshopScenes", () => ({
  useWorkshopScenes: () => ({ data: state.scenes, isLoading: false }),
  useEditSceneText: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock("@/components/workshop/WorkshopFeed/WorkshopFeed", () => ({
  WorkshopFeed: (props: {
    storyboard?: Parameters<typeof StoryboardGrid>[0];
    onSelect: (id: string | null) => void;
  }) => (
    <div data-testid="workshop-feed-mock">
      {props.storyboard ? <StoryboardGrid {...props.storyboard} /> : null}
    </div>
  ),
}));

beforeEach(() => {
  state.scenes = storyboardScenes([scene("s1", 1), scene("s2", 2)], new Map());
  state.items = [workshopCharacterizationProject];
  state.clients = [];
});

describe("CarmenWorkshop characterization", () => {
  it("keeps the default board selection and Carmen context on load", async () => {
    renderCarmenWorkshopHarness(<CarmenWorkshop />, "/");
    await waitFor(() =>
      expect(getWorkshopContext()).toMatchObject({
        projectId: workshopCharacterizationProject.id,
        title: workshopCharacterizationProject.title,
      }),
    );
    expect(getWorkshopContext()).toMatchSnapshot();
  });
});
