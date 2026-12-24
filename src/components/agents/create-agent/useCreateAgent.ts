import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { supabase } from "@/integrations/supabase/client";
import type { AgentTemplate } from "./agentTemplates";

type NewAgent = { name: string; talent: string; template: AgentTemplate };

/** Creates an agent of the current org from a template, with its starter knowledge. */
export function useCreateAgent(onCreated: (agentId: string) => void) {
  const { tenantId } = useCurrentTenant();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (agent: NewAgent) => {
      if (!tenantId) {
        throw new Error("missing tenant");
      }
      const id = await insertAgent(tenantId, agent);
      return {
        id,
        knowledgeError: await insertKnowledge(tenantId, id, agent.template),
      };
    },
    onSuccess: ({ id, knowledgeError }) => {
      queryClient.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      onCreated(id);
      // The agent exists either way; a retry would create a second one.
      if (knowledgeError) {
        toast.error(`הסוכן נוצר, אבל שלד הידע לא נשמר: ${knowledgeError}`);
      } else {
        toast.success("סוכן נוצר");
      }
    },
    onError: (e) => toast.error(e.message),
  });
}

async function insertAgent(
  tenantId: string,
  { name, talent, template }: NewAgent,
): Promise<string> {
  const { data, error } = await supabase
    .from("ai_agents")
    .insert({
      ...template.settings,
      tenant_id: tenantId,
      name,
      talent,
      engine: "gemini-3-flash",
      active: true,
    })
    .select("id")
    .single();
  if (error) {
    throw error;
  }
  return data.id;
}

/** Saves the template's knowledge items; returns the error text when that fails. */
async function insertKnowledge(
  tenantId: string,
  agentId: string,
  template: AgentTemplate,
): Promise<string | null> {
  if (template.knowledge.length === 0) {
    return null;
  }
  const { error } = await supabase.from("agent_knowledge_items").insert(
    template.knowledge.map((item) => ({
      ...item,
      tenant_id: tenantId,
      agent_id: agentId,
      kind: "note",
    })),
  );
  return error?.message ?? null;
}
