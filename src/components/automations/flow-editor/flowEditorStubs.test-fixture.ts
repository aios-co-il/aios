/**
 * Stubs around the flow editor: React Flow renders its props as text and
 * hands its callbacks to `ui`, child panels print their props, and the
 * router, tenant, toast and Supabase hooks are fakes that write to `log`.
 */
import { createElement, type ReactNode } from "react";
import { vi } from "vitest";
import { fakeSupabase, log, world } from "./flowEditorWorld.test-fixture";

type IdFn = (id: string) => void;
interface RfNode {
  id: string;
  data: {
    nodeData?: { step_type: string };
    onDelete: IdFn;
    onSelect: IdFn;
    onDisconnect?: IdFn;
  };
}
interface RfEdge {
  source: string;
  target: string;
  data: { onInsert: (source: string, target: string) => void };
}
interface RfProps {
  nodes?: Array<RfNode>;
  edges?: Array<RfEdge>;
  onConnect?: (connection: object) => void;
  onNodeClick?: (event: null, node: { id: string }) => void;
  onPaneClick?: () => void;
}
interface PanelProps {
  onUpdate?: (id: string, updates: object) => void;
  onClose?: () => void;
}
const ui = vi.hoisted(() => ({
  rf: {} as RfProps,
  menus: [] as Array<{ label?: string; onAdd: (type: string) => void }>,
  panel: {} as PanelProps,
  params: {} as Record<string, string>,
}));

export { ui };

/** Plain JSON of a value, with functions shown by name only. */
export function plain(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    typeof v === "function" ? "fn" : v?.$$typeof ? "element" : v,
  );
}

function text(name: string, props: object, children?: ReactNode) {
  return createElement("pre", { "data-stub": name }, plain(props), children);
}

vi.mock("@xyflow/react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ReactFlow: (props: RfProps & { children?: ReactNode }) => {
    ui.rf = props;
    return text("flow", props, props.children);
  },
  Background: (props: object) => text("background", props),
  Controls: () => null,
  MiniMap: (props: { nodeColor: (node: object) => string }) =>
    text("minimap", [
      ...(ui.rf.nodes ?? []).map((n: object) => props.nodeColor(n)),
      props.nodeColor({ id: "x", data: {} }),
      props.nodeColor({ id: "y", data: { nodeData: { step_type: "?" } } }),
    ]),
}));
vi.mock("@/components/automations/FlowNode", () => ({
  FlowNodeRF: () => null,
}));
vi.mock("@/components/automations/InsertableEdge", () => ({
  InsertableEdge: () => null,
}));
vi.mock("@/components/automations/AddStepMenu", () => ({
  AddStepMenu: (props: { label?: string; onAdd: (type: string) => void }) => {
    ui.menus.push(props);
    return text("menu", props);
  },
}));
vi.mock("@/components/automations/StepConfigPanel", () => ({
  StepConfigPanel: (props: PanelProps) => {
    ui.panel = props;
    return text("panel", props);
  },
}));
vi.mock("@/components/automations/LeadRunButtons", () => ({
  LeadRunButtons: (props: object) => text("lead-run", props),
}));
vi.mock("@/components/automations/ManualTriggerDialog", () => ({
  ManualTriggerDialog: (props: object) => text("manual", props),
}));
vi.mock("@/components/automations/ExecutionHistoryPanel", () => ({
  ExecutionHistoryPanel: (props: object) => text("history", props),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: fakeSupabase }));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: world.current.tenantId }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => `/org${p}` }),
}));
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: (t: object) => log.push(`toast ${plain(t)}`) }),
}));
vi.mock("react-router-dom", () => ({
  useParams: () => ui.params,
  useNavigate: () => (path: string) => log.push(`navigate ${path}`),
}));
