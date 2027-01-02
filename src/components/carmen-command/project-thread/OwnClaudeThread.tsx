import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ProjectThreadButton } from "./ProjectThreadButton";

/** The button to the user's thread with their own Claude; nothing for a user without one. */
export function OwnClaudeThread({ tenantId }: { tenantId: string | null }) {
  const { data: label } = useQuery({
    queryKey: ["own-claude-label", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase.rpc("own_claude_label", {
            p_tenant_id: tenantId,
          });
          if (error) {
            throw error;
          }
          return data;
        }
      : skipToken,
  });

  return tenantId && label ? (
    <ProjectThreadButton talksTo={{ ownClaudeOf: tenantId }} label={label} />
  ) : null;
}
