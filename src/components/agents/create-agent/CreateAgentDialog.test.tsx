import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CreateAgentDialog } from "./CreateAgentDialog";

const { inserts, failing, toast } = vi.hoisted(() => ({
  inserts: [] as Array<{ table: string; values: unknown }>,
  failing: new Set<string>(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "org-1" }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      insert: (values: unknown) => {
        inserts.push({ table, values });
        const error = failing.has(table) ? new Error("נחסם") : null;
        const result = Promise.resolve({ data: { id: "agent-1" }, error });
        return Object.assign(result, {
          select: () => ({ single: () => result }),
        });
      },
    }),
  },
}));

beforeEach(() => {
  inserts.length = 0;
  failing.clear();
  vi.clearAllMocks();
});

async function createFrom(template: string, name?: string) {
  const user = userEvent.setup();
  const onCreated = vi.fn();
  render(
    withTestQuery(
      <CreateAgentDialog open onOpenChange={vi.fn()} onCreated={onCreated} />,
    ),
  );
  await user.click(screen.getByRole("button", { name: template }));
  if (name) {
    await user.type(screen.getByLabelText("שם"), name);
  }
  await user.click(screen.getByRole("button", { name: "צור סוכן" }));
  return onCreated;
}

describe("CreateAgentDialog", () => {
  it("creates the sales agent with two lead tools and its knowledge outline, in the current org", async () => {
    const onCreated = await createFrom("סוכן מכירות");
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("agent-1"));

    const [agent, knowledge] = inserts;
    expect(agent).toMatchObject({
      table: "ai_agents",
      values: {
        tenant_id: "org-1",
        name: "סוכן מכירות",
        allowed_tools: ["add_lead_update", "update_lead_status"],
        system_prompt: expect.stringContaining("ליד"),
      },
    });
    expect(knowledge.table).toBe("agent_knowledge_items");
    expect(knowledge.values).toContainEqual(
      expect.objectContaining({
        tenant_id: "org-1",
        agent_id: "agent-1",
        title: "מחירים ותנאים",
      }),
    );
    expect(toast.success).toHaveBeenCalled();
  });

  it("creates an empty agent as before", async () => {
    const onCreated = await createFrom("סוכן ריק", "רון");
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(inserts).toEqual([
      {
        table: "ai_agents",
        values: {
          tenant_id: "org-1",
          name: "רון",
          talent: "",
          engine: "gemini-3-flash",
          active: true,
        },
      },
    ]);
  });

  it("says so when the agent was created without its knowledge outline", async () => {
    failing.add("agent_knowledge_items");
    const onCreated = await createFrom("סוכן מכירות");
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith("agent-1"));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("נחסם"));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("stays open when the agent was not created", async () => {
    failing.add("ai_agents");
    const onCreated = await createFrom("סוכן מכירות");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("נחסם"));
    expect(onCreated).not.toHaveBeenCalled();
  });
});
