import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { Json } from "@/integrations/supabase/types";

export type DeliveryMode = "pull" | "webhook";

/** A page's webhook subscription as stored in the integration's settings. */
export interface PageSubscription {
  status?: string;
  subscribed_at?: string;
}

interface DeliverySettings {
  delivery_mode?: string;
  page_subscriptions?: Record<string, PageSubscription>;
}

async function readSettings(integrationId: string): Promise<DeliverySettings> {
  const { data } = await supabase
    .from("tenant_integrations")
    .select("settings")
    .eq("id", integrationId)
    .maybeSingle();
  return (data?.settings as DeliverySettings | null) ?? {};
}

/**
 * How a Facebook integration receives leads (pull every minute or Meta's
 * webhook), its pages' webhook subscriptions, and the calls that change them.
 */
export function useDeliveryMode(integrationId?: string, pageId?: string) {
  const { toast } = useToast();
  const [mode, setMode] = useState<DeliveryMode>("pull");
  const [pageSubs, setPageSubs] = useState<Record<string, PageSubscription>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  async function loadSettings() {
    if (!integrationId) {
      return;
    }
    setLoading(true);
    const s = await readSettings(integrationId);
    setMode(s.delivery_mode === "webhook" ? "webhook" : "pull");
    setPageSubs(s.page_subscriptions ?? {});
    setLoading(false);
  }

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId]);

  async function updateMode(newMode: DeliveryMode) {
    if (!integrationId) {
      return;
    }
    setMode(newMode);
    const s = await readSettings(integrationId);
    await supabase
      .from("tenant_integrations")
      .update({ settings: { ...s, delivery_mode: newMode } as unknown as Json })
      .eq("id", integrationId);
    toast({
      title: "מצב נשמר",
      description: newMode === "webhook" ? "Webhook מיידי" : "משיכה כל דקה",
    });
  }

  async function subscribePage() {
    if (!integrationId || !pageId) {
      return;
    }
    setSubscribing(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "facebook-subscribe-page",
        {
          body: {
            integration_id: integrationId,
            page_id: pageId,
            action: "subscribe",
          },
        },
      );
      if (error) {
        throw error;
      }
      const failure = (data as { error?: string } | null)?.error;
      if (failure) {
        throw new Error(failure);
      }
      toast({ title: "העמוד נרשם ל-Webhook" });
      await loadSettings();
    } catch (e) {
      toast({
        title: "שגיאה ברישום העמוד",
        description:
          (e as Error | undefined)?.message ||
          "בדוק שה-Access Token כולל pages_manage_metadata",
        variant: "destructive",
      });
    } finally {
      setSubscribing(false);
    }
  }

  const pageStatus = pageId ? pageSubs[pageId] : null;
  return { mode, loading, subscribing, pageStatus, updateMode, subscribePage };
}
