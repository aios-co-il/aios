import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useTenantPath } from "@/hooks/useTenantPath";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Brain, Key, AlertCircle } from "lucide-react";
import {
  emptyKeyForm,
  PROVIDERS,
  type ProviderKey,
} from "@/components/llm-settings/providers";
import { ProviderKeyCard } from "@/components/llm-settings/ProviderKeyCard";
import { SpeechKeysCard } from "@/components/llm-settings/SpeechKeysCard";
import { AiUsageCard } from "@/components/ai-usage/AiUsageCard";

export type LLMSettingsProps = {
  /** Render inside a host screen (e.g. Carmen's side panel): no page chrome, no navigation. */
  embedded?: boolean;
};

export default function LLMSettings({
  embedded = false,
}: LLMSettingsProps = {}) {
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const { buildPath } = useTenantPath();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Existing 'llm' integration for this tenant (last 4 of each saved key, for display only).
  const { data: integration, isLoading } = useQuery({
    queryKey: ["llm-integration", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return null;
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, user_id, settings, is_active")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "llm")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });

  const savedSettings = (integration?.settings as Record<string, string>) || {};

  // Inputs hold NEW values only. An empty input means "keep the existing key".
  const [form, setForm] = useState<Record<ProviderKey, string>>(emptyKeyForm);

  useEffect(() => {
    // Reset inputs whenever the saved record loads/changes.
    setForm(emptyKeyForm());
  }, [integration?.id]);

  const hasKey = (key: ProviderKey) =>
    typeof savedSettings[key] === "string" && savedSettings[key].length > 0;

  const last4 = (key: ProviderKey) =>
    hasKey(key) ? savedSettings[key].slice(-4) : null;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!tenantId || !userId) {
        throw new Error("משתמש לא מחובר");
      }

      // Merge: only overwrite a provider's key when a new value was typed.
      const mergedSettings: Record<string, string> = { ...savedSettings };
      let changed = false;
      for (const p of PROVIDERS) {
        const v = form[p.key].trim();
        if (v) {
          mergedSettings[p.key] = v;
          changed = true;
        }
      }
      if (!changed && integration) {
        return integration.id; // nothing new typed
      }

      const payload: any = {
        tenant_id: tenantId,
        user_id: userId,
        integration_type: "llm",
        is_active: true,
        display_name: "מודלי AI (LLMs)",
        settings: mergedSettings,
      };

      if (integration) {
        const { error } = await supabase
          .from("tenant_integrations")
          .update(payload)
          .eq("id", integration.id);
        if (error) {
          throw error;
        }
        return integration.id;
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .insert([payload])
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      return data.id as string;
    },
    onSuccess: () => {
      toast({ title: "נשמר בהצלחה", description: "מפתחות ה-AI עודכנו" });
      setForm(emptyKeyForm());
      queryClient.invalidateQueries({
        queryKey: ["llm-integration", tenantId],
      });
      queryClient.invalidateQueries({
        queryKey: ["llm-connected-providers", tenantId],
      });
    },
    onError: (e: Error) =>
      toast({ variant: "destructive", title: "שגיאה", description: e.message }),
  });

  const connectedCount = PROVIDERS.filter((p) => hasKey(p.key)).length;

  return (
    <div
      className={embedded ? "w-full" : "container mx-auto p-6 max-w-3xl"}
      dir="rtl"
    >
      {!embedded && (
        <>
          <Button
            variant="ghost"
            onClick={() => navigate(buildPath("/integrations"))}
            className="mb-6"
          >
            <ArrowRight className="h-4 w-4 ml-2" />
            חזרה לאינטגרציות
          </Button>

          <div className="mb-8 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600">
              <Brain className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold">מודלי AI (LLMs)</h1>
              <p className="text-muted-foreground">
                חבר את מפתחות ה-API שלך. הסוכנים משתמשים ב-GPT, Claude ו-Gemini.
                סטודיו הווידאו משתמש ב-ElevenLabs, ב-Higgsfield וב-Kling.
              </p>
            </div>
          </div>
        </>
      )}

      <Alert className={embedded ? "mb-4" : "mb-6"}>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          המפתחות נשמרים ב-Supabase של הארגון שלך ומשמשים את הסוכנים בלבד. מספיק
          לחבר ספק אחד כדי להתחיל
          {connectedCount > 0 && (
            <>
              {" "}
              — כרגע מחוברים <strong>{connectedCount}</strong> מתוך{" "}
              {PROVIDERS.length}.
            </>
          )}
        </AlertDescription>
      </Alert>

      {isLoading ? (
        <p className="text-muted-foreground text-center py-8">טוען...</p>
      ) : (
        <div className="grid gap-4">
          {PROVIDERS.map((p) => (
            <ProviderKeyCard
              key={p.key}
              provider={p}
              last4={last4(p.key)}
              value={form[p.key]}
              onChange={(value) => setForm({ ...form, [p.key]: value })}
            />
          ))}

          <div className="flex justify-end">
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
            >
              <Key className="h-4 w-4 ml-2" />
              {saveMutation.isPending ? "שומר..." : "שמור מפתחות"}
            </Button>
          </div>
        </div>
      )}
      {tenantId && !isLoading && (
        <div className="my-4">
          <SpeechKeysCard
            tenantId={tenantId}
            integration={
              integration
                ? { id: integration.id, settings: savedSettings }
                : null
            }
          />
        </div>
      )}
      <AiUsageCard />
    </div>
  );
}
