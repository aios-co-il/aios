import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";

const DEFAULT_ENGINE = "google/gemini-2.5-flash";

/** The new agent's form state and the insert into the org's ai_agents; a success clears the form. */
export function useCreateAgent(
  tenantId: string | undefined,
  onCreated: (agentId: string) => void,
) {
  const [name, setName] = useState("");
  const [engine, setEngine] = useState(DEFAULT_ENGINE);
  const [personality, setPersonality] = useState("");
  const [soul, setSoul] = useState("");
  const [talent, setTalent] = useState("");

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!tenantId || !name.trim()) {
        throw new Error("שם הסוכן הוא שדה חובה");
      }
      const { data, error } = await supabase
        .from("ai_agents")
        .insert({
          tenant_id: tenantId,
          name: name.trim(),
          engine,
          personality: personality.trim() || null,
          soul: soul.trim() || null,
          talent: talent.trim() || null,
        })
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      return data.id;
    },
    onSuccess: (agentId) => {
      setName("");
      setEngine(DEFAULT_ENGINE);
      setPersonality("");
      setSoul("");
      setTalent("");
      onCreated(agentId);
    },
  });

  return {
    fields: { name, engine, personality, soul, talent },
    setters: { setName, setEngine, setPersonality, setSoul, setTalent },
    createMutation,
  };
}
