import { requiresApproval } from "../../../../supabase/functions/github-agent/actions/approval-decision.ts";
import { z } from "zod";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * The panel's actions: save the token, send a support message (keeping the
 * reply), and approve or reject a queued action.
 */
export function useGithubAgentActions(tenantId: string | null | undefined) {
  const queryClient = useQueryClient();
  const [showToken, setShowToken] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  const [repoInput, setRepoInput] = useState(
    import.meta.env.VITE_GITHUB_REPO ?? "",
  );
  const [chatMessage, setChatMessage] = useState("");
  const [chatResponse, setChatResponse] = useState<ChatSupportResponse | null>(
    null,
  );
  const [isSending, setIsSending] = useState(false);

  // Save GitHub token: the database keeps it in Vault; the browser never reads it back.
  const saveToken = useMutation({
    mutationFn: async () => {
      if (!tenantId || !tokenInput) {
        throw new Error("Missing data");
      }

      const { error } = await supabase.rpc("save_github_agent_token", {
        p_tenant_id: tenantId,
        p_token: tokenInput,
        p_repo: repoInput,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["agent-credentials", tenantId],
      });
      toast.success("GitHub Token נשמר בהצלחה");
      setTokenInput("");
    },
    onError: (e: Error) =>
      toast.error("שגיאה: " + (thrownMessage(e) || "Unknown")),
  });

  // Send chat support message
  /** Validate the support response before rendering it. */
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

      setChatResponse(parseChatSupportResponse(data));
      setChatMessage("");
      queryClient.invalidateQueries({
        queryKey: ["agent-approvals", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["agent-action-log", tenantId],
      });
    } catch (e) {
      toast.error("שגיאה: " + (thrownMessage(e) || "Unknown"));
    } finally {
      setIsSending(false);
    }
  }

  // Approve/reject action
  /** Apply the explicit decision through the GitHub agent. */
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
    } catch (e) {
      toast.error("שגיאה: " + (thrownMessage(e) || "Unknown"));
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

const text = z
  .union([z.string(), z.number()])
  .transform(String)
  .optional()
  .catch(undefined);

const chatSupportResponseSchema = z.object({
  response: text,
  action_needed: z.string().optional().catch(undefined),
  requires_approval: z.unknown().transform(requiresApproval),
  severity: text,
});

export type ChatSupportResponse = z.infer<typeof chatSupportResponseSchema>;

/** github-agent chat_support reply; null when the body is not an object. */
export function parseChatSupportResponse(
  data: unknown,
): ChatSupportResponse | null {
  const parsed = chatSupportResponseSchema.safeParse(data);

  return parsed.success ? parsed.data : null;
}

const thrownSchema = z.object({ message: z.string().optional() });

/** The `message` of a thrown value as a string, or undefined when it has none. */
export function thrownMessage(e: unknown): string | undefined {
  const parsed = thrownSchema.safeParse(e);
  if (!parsed.success || parsed.data.message == null) {
    return undefined;
  }

  return parsed.data.message;
}
