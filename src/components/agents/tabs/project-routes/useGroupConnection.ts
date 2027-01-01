import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The org's group connection: whether it is saved, the groups it answers and which came from a project. */
export function useGroupConnection(tenantId: string) {
  return useQuery({
    queryKey: ["claude-group-connection", tenantId],
    queryFn: tenantId
      ? async () => {
          const [connection, chats] = await Promise.all([
            supabase
              .from("claude_group_connections")
              .select("active")
              .eq("tenant_id", tenantId)
              .maybeSingle(),
            supabase
              .from("claude_group_chats")
              .select("group_chat_id, work_route_id")
              .eq("tenant_id", tenantId),
          ]);
          const error = connection.error ?? chats.error;
          if (error) {
            throw error;
          }
          return {
            connected: connection.data?.active === true,
            groups: (chats.data ?? []).map((chat) => ({
              chatId: chat.group_chat_id,
              fromProject: chat.work_route_id !== null,
            })),
          };
        }
      : skipToken,
  });
}

/** Saves the routine's address and token, and connects, disconnects or returns a group. */
export function useGroupConnectionMutations(tenantId: string) {
  const queryClient = useQueryClient();

  /** A moved group leaves its project, so the projects are read again too. */
  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["claude-group-connection", tenantId],
      }),
      queryClient.invalidateQueries({ queryKey: ["carmen-project-routes"] }),
    ]);
  }

  const save = useMutation({
    mutationFn: async (routine: { url: string; token: string }) => {
      const { error } = await supabase.rpc("claude_group_connection_save", {
        p_tenant_id: tenantId,
        p_fire_url: routine.url,
        p_fire_token: routine.token,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });

  const setGroup = useMutation({
    mutationFn: async (group: { chatId: string; connected: boolean }) => {
      const { error } = await supabase.rpc("claude_group_chat_set", {
        p_tenant_id: tenantId,
        p_group_chat_id: group.chatId,
        p_connected: group.connected,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });

  const returnGroup = useMutation({
    mutationFn: async (chatId: string) => {
      const { error } = await supabase.rpc("claude_group_chat_return", {
        p_tenant_id: tenantId,
        p_group_chat_id: chatId,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: refresh,
  });

  return { save, setGroup, returnGroup };
}
