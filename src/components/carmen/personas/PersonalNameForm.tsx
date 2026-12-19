import { useEffect, useState } from "react";
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  customNameQueryKey,
  loadCustomDisplayName,
  saveCustomDisplayName,
} from "./personaQueries";

/** Per-user display name override saved on `carmen_persona_choices`. */
export function PersonalNameForm({
  fallbackPersonaKey,
}: {
  fallbackPersonaKey: string;
}) {
  const tenantId = useOptionalTenant()?.currentTenantId ?? null;
  const { userId } = useCurrentUser();
  const queryClient = useQueryClient();
  const { data: savedName } = useQuery({
    queryKey: customNameQueryKey(tenantId, userId),
    staleTime: 30 * 60 * 1000,
    queryFn:
      tenantId && userId
        ? () => loadCustomDisplayName(tenantId, userId)
        : skipToken,
  });
  const [nameDraft, setNameDraft] = useState(savedName ?? "");

  useEffect(() => {
    setNameDraft(savedName ?? "");
  }, [savedName]);

  const mutation = useMutation({
    mutationFn: (value: string) =>
      saveCustomDisplayName(tenantId, value, fallbackPersonaKey),
    onSuccess: async (_data, value) => {
      const key = customNameQueryKey(tenantId, userId);
      await queryClient.cancelQueries({ queryKey: key, exact: true });
      queryClient.setQueryData(key, value.trim() || null);
      toast.success("השם האישי נשמר");
    },
    onError: (error: Error) => {
      console.error("[PersonalNameForm] שמירת השם האישי נכשלה", error);
      toast.error("שמירת השם האישי נכשלה");
    },
  });

  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded-lg border bg-muted/20 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate(nameDraft);
      }}
    >
      <div className="min-w-[12rem] flex-1 space-y-1">
        <label
          htmlFor="personal-assistant-name"
          className="text-xs font-medium text-muted-foreground"
        >
          השם האישי שלי לעוזרת (רק עבורך)
        </label>
        <Input
          id="personal-assistant-name"
          value={nameDraft}
          maxLength={40}
          placeholder="למשל: לילו"
          onChange={(event) => setNameDraft(event.target.value)}
        />
      </div>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        disabled={mutation.isPending}
      >
        שמירת שם
      </Button>
    </form>
  );
}
