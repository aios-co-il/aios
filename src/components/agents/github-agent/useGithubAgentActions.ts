import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * The panel's actions: save the token, send a support message (keeping the
 * reply), and approve or reject a queued action.
 */
export function useGithubAgentActions(
  tenantId: string | null | undefined,
  credential: any,
) {
  const queryClient = useQueryClient();
  const [showToken, setShowToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [repoInput, setRepoInput] = useState(
    import.meta.env.VITE_GITHUB_REPO ?? "",
  );
  const [chatMessage, setChatMessage] = useState("");
  const [chatResponse, setChatResponse] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);

  // Save GitHub token
  const saveToken = useMutation({
    mutationFn: async () => {
      if (!tenantId || !tokenInput) {
        throw new Error("Missing data");
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (credential) {
        await supabase
          .from("agent_credentials" as any)
          .update({
            encrypted_value: tokenInput,
            metadata: { repo: repoInput },
            updated_at: new Date().toISOString(),
          })
          .eq("id", (credential as any).id);
      } else {
        await supabase.from("agent_credentials" as any).insert({
          tenant_id: tenantId,
          credential_type: "github_token",
          credential_name: "default",
          encrypted_value: tokenInput,
          metadata: { repo: repoInput },
          created_by: user?.id,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["agent-credentials", tenantId],
      });
      toast.success("GitHub Token נשמר בהצלחה");
      setTokenInput("");
    },
    onError: (e: any) => toast.error("שגיאה: " + e.message),
  });

  // Send chat support message
  async function sendChat() {
    if (!chatMessage.trim() || !tenantId) {
      return;
    }
    setIsSending(true);
    setChatResponse(null);

    try {
      const { data, error } = await supabase.functions.invoke("github-agent", {
        body: {
          action: "chat_support",
          tenant_id: tenantId,
          message: chatMessage,
        },
      });

      if (error) {
        throw error;
      }
      setChatResponse(data);
      setChatMessage("");
      queryClient.invalidateQueries({
        queryKey: ["agent-approvals", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["agent-action-log", tenantId],
      });
    } catch (e: any) {
      toast.error("שגיאה: " + (e.message || "Unknown"));
    } finally {
      setIsSending(false);
    }
  }

  // Approve/reject action
  async function handleApproval(
    approvalId: string,
    action: "approve_action" | "reject_action",
  ) {
    try {
      const { error } = await supabase.functions.invoke("github-agent", {
        body: { action, tenant_id: tenantId, approval_id: approvalId },
      });
      if (error) {
        throw error;
      }
      toast.success(action === "approve_action" ? "אושר!" : "נדחה");
      queryClient.invalidateQueries({
        queryKey: ["agent-approvals", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["agent-action-log", tenantId],
      });
    } catch (e: any) {
      toast.error("שגיאה: " + e.message);
    }
  }

  return {
    showToken,
    setShowToken,
    tokenInput,
    setTokenInput,
    repoInput,
    setRepoInput,
    chatMessage,
    setChatMessage,
    chatResponse,
    isSending,
    saveToken,
    sendChat,
    handleApproval,
  };
}
