import {
  MAX_SUGGESTION_CHARS,
  type SuggestionAnswer,
} from "@functions/suggest-correction/contract.ts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { supabase } from "@/integrations/supabase/client";

const PAUSE_MS = 900;
// A word or two is still being thought of.
const MIN_CHARS = 8;

/** A fix for the text once the user stops typing, until they type on or wave it off. */
export function useTypingSuggestion(
  text: string,
  tenantId: string | null | undefined,
): {
  suggestion: string | null;
  /** No more suggestions for this exact text: the user took it or waved it off. */
  settle: (text: string) => void;
} {
  const [done, setDone] = useState<string | null>(null);
  // The organization that has no suggestions: its users' words are not sent.
  const [stopped, setStopped] = useState<string | null>(null);
  const typed = text.trim();
  const settled = useDebouncedValue(typed, PAUSE_MS);

  const { data } = useQuery({
    queryKey: ["typing-suggestion", tenantId, settled],
    enabled:
      !!tenantId &&
      stopped !== tenantId &&
      settled === typed &&
      settled !== done &&
      settled.length >= MIN_CHARS &&
      settled.length <= MAX_SUGGESTION_CHARS,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const answer = await askForSuggestion(settled, tenantId);
      if (answer && !answer.enabled) {
        setStopped(tenantId ?? null);
      }
      return answer?.suggestion ?? null;
    },
  });

  const current = settled === typed && settled !== done;
  return {
    suggestion: current ? (data ?? null) : null,
    settle: (settledText) => setDone(settledText.trim()),
  };
}

/** The function's answer, or null when it failed: a missing suggestion never bothers the user. */
async function askForSuggestion(
  text: string,
  tenantId: string | null | undefined,
): Promise<SuggestionAnswer | null> {
  const { data, error } = await supabase.functions.invoke<SuggestionAnswer>(
    "suggest-correction",
    { body: { text, tenant_id: tenantId } },
  );
  if (error) {
    console.warn("[typing-suggestion] not available", error);
    return null;
  }
  return data;
}
