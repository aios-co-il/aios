import { supabase } from "@/integrations/supabase/client";
import { getUnifiedCallbackUrl } from "./callbackUrl";
import type { PendingConnection } from "./types";
import { getWorkspaceCalendarIntegration } from "./workspaceCalendarIntegration";

export async function openUnifiedCalendarConnection({
  tenantId,
}: {
  tenantId: string;
}) {
  if (!tenantId) {
    throw new Error("לא נמצא ארגון פעיל.");
  }

  const popup = window.open(
    "about:blank",
    "unified-calendar-auth",
    "width=600,height=700,left=100,top=100",
  );

  if (!popup) {
    throw new Error("חלון הקופץ נחסם. נא לאפשר חלונות קופצים ולנסות שוב.");
  }

  try {
    const { integration, category } =
      await getWorkspaceCalendarIntegration(tenantId);
    const flowUid = crypto.randomUUID();
    const pendingConnection: PendingConnection = {
      category,
      integration_type: integration.type,
      tenant_id: tenantId,
      flow_uid: flowUid,
    };

    sessionStorage.setItem(
      "unified_pending_connection",
      JSON.stringify(pendingConnection),
    );

    const { data, error } = await supabase.functions.invoke(
      "unified-connections",
      {
        body: {
          action: "get_embed_url",
          tenant_id: tenantId,
          category,
          integration_type: integration.type,
          success_redirect: getUnifiedCallbackUrl().toString(),
          failure_redirect: window.location.href,
          state: window.btoa(JSON.stringify(pendingConnection)),
          uid: flowUid,
        },
      },
    );

    if (error) {
      throw error;
    }

    if (!data?.embed_url) {
      throw new Error("לא התקבל קישור חיבור מ-Unified.");
    }

    popup.location.href = data.embed_url;
  } catch (error) {
    try {
      popup.close();
    } catch {
      // noop
    }
    throw error;
  }
}
