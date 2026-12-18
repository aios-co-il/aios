import { createElement } from "react";
import { vi } from "vitest";

/** Every call the editor makes outside itself, in order. */
const editorDb = vi.hoisted(() => ({
  calls: [] as Array<[string, string, unknown]>,
  fail: false,
}));

export { editorDb };

/** A tab stand-in that shows which tab rendered and with which props. */
const stub = vi.hoisted(
  () => (name: string) => (props: object) =>
    createElement(
      "div",
      { "data-tab": name },
      `${name}(${Object.keys(props).sort().join(",")})`,
    ),
);

vi.mock("@/components/agents/tabs/ProfileTab", () => ({
  ProfileTab: stub("Profile"),
}));
vi.mock("@/components/agents/tabs/GoalsTab", () => ({
  GoalsTab: stub("Goals"),
}));
vi.mock("@/components/agents/tabs/ToolsTab", () => ({
  ToolsTab: stub("Tools"),
}));
vi.mock("@/components/agents/tabs/KnowledgeTab", () => ({
  KnowledgeTab: stub("Knowledge"),
}));
vi.mock("@/components/agents/tabs/MemoryTab", () => ({
  MemoryTab: stub("Memory"),
}));
vi.mock("@/components/agents/tabs/TasksTab", () => ({
  TasksTab: stub("Tasks"),
}));
vi.mock("@/components/agents/tabs/CostTab", () => ({ CostTab: stub("Cost") }));
vi.mock("@/components/agents/tabs/ApprovalsTab", () => ({
  ApprovalsTab: stub("Approvals"),
}));
vi.mock("@/components/agents/tabs/UserProfilesTab", () => ({
  UserProfilesTab: stub("UserProfiles"),
}));
vi.mock("@/components/agents/tabs/ToolRegistryTab", () => ({
  ToolRegistryTab: stub("ToolRegistry"),
}));
vi.mock("@/components/agents/tabs/RunsTab", () => ({ RunsTab: stub("Runs") }));
vi.mock("@/components/agents/tabs/SupervisorTab", () => ({
  SupervisorTab: stub("Supervisor"),
}));
vi.mock("@/components/agents/tabs/McpConnectionsTab", () => ({
  McpConnectionsTab: stub("Mcp"),
}));
vi.mock("@/components/agents/tabs/EvalsTab", () => ({
  EvalsTab: stub("Evals"),
}));
vi.mock("@/components/agents/tabs/AgentAccessTab", () => ({
  AgentAccessTab: stub("Access"),
}));
vi.mock("@/components/agents/tabs/CarmenConversationAccessTab", () => ({
  CarmenConversationAccessTab: stub("ConversationAccess"),
}));
vi.mock("@/components/agents/tabs/AgentLearningTab", () => ({
  AgentLearningTab: stub("Learning"),
}));
vi.mock("@/pages/SkinsManager", () => ({ default: stub("Skins") }));
vi.mock("@/components/agents/BrainSelector", () => ({
  BrainSelector: (p: { value: string; onChange: (v: string) => void }) =>
    createElement(
      "button",
      { onClick: () => p.onChange("gpt5") },
      `brain:${p.value}`,
    ),
}));
vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ image: "https://cdn/identity.png" }),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-a" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => `/t/acme${p}` }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => editorDb.calls.push(["toast", "success", m]),
    error: (m: string) => editorDb.calls.push(["toast", "error", m]),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      update: (p: unknown) => {
        editorDb.calls.push([table, "update", p]);
        return {
          eq: (c: string, v: unknown) => {
            editorDb.calls.push([table, "eq", [c, v]]);
            return Promise.resolve({
              error: editorDb.fail ? new Error("update failed") : null,
            });
          },
        };
      },
    }),
  },
}));

export const plainAgent = {
  id: "agent-a",
  name: "סוכן מכירות",
  engine: "gem-flash",
  active: true,
  talent: "מכירות",
  metadata: null,
};

export const carmenAgent = {
  id: "agent-c",
  name: "Carmen",
  engine: "anthropic/claude",
  active: false,
  talent: null,
  metadata: {
    visual_identity: { displayName: "כרמנית", avatarPath: "p/c.png" },
  },
};
