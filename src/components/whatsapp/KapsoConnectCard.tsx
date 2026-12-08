import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, Zap } from "lucide-react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useTenantPath } from "@/hooks/useTenantPath";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  KapsoConnectErrorCode,
  SavedLine,
} from "../../../supabase/functions/kapso-whatsapp-connect/response";

const KAPSO_ERRORS: Partial<Record<KapsoConnectErrorCode, string>> = {
  kapso_not_configured: "החיבור דרך Kapso עדיין לא הוגדר בסביבה הזו.",
  kapso_request_failed: "Kapso לא ענתה כמו שצריך. נסו שוב בעוד רגע.",
  kapso_no_connected_numbers:
    "לא נמצא מספר מחובר ב־Kapso. ודאו שהתהליך הסתיים ונסו שוב.",
  number_connected_to_another_organization:
    "המספר הזה כבר מחובר לארגון אחר ב־AIOS.",
  number_connected_directly:
    "המספר כבר מחובר ישירות למטא בארגון הזה. נתקו אותו קודם ואז חברו דרך Kapso.",
  forbidden: "אין לכם הרשאה לחבר מספר בארגון הזה.",
};

/**
 * Connect an official WhatsApp number through Kapso: a button that opens
 * Kapso's setup link, and the return from it (`?kapso=connected`), which
 * saves the connected number as a line of this organization.
 */
export function KapsoConnectCard({ tenantId }: { tenantId: string }) {
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const completedRef = useRef(false);
  const { buildPath } = useTenantPath();

  const startMutation = useMutation({
    mutationFn: () =>
      invokeKapsoConnect<{ url: string }>({
        action: "start",
        tenant_id: tenantId,
        // The settings route mounts this card again; an embedded panel's
        // query would be lost on the way back.
        return_path: buildPath("meta-whatsapp-settings"),
      }),
    onSuccess: ({ url }) => {
      window.location.assign(url);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const completeMutation = useMutation({
    mutationFn: (phoneNumberId: string | null) =>
      invokeKapsoConnect<{ connections: Array<SavedLine> }>({
        action: "complete",
        tenant_id: tenantId,
        ...(phoneNumberId ? { phone_number_id: phoneNumberId } : {}),
      }),
    onSuccess: ({ connections }) => {
      const names = connections
        .map((line) => line.verified_name || line.display_phone_number)
        .filter(Boolean)
        .join(", ");
      toast.success(names ? `המספר חובר: ${names}` : "המספר חובר בהצלחה");
    },
    onError: (error: Error) => toast.error(error.message),
    // A partial failure may still have saved some numbers.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: ["meta-whatsapp-integrations", tenantId],
      }),
  });
  const completeSetup = completeMutation.mutate;

  useEffect(() => {
    // Kapso appends its own parameters (phone_number_id, status, …) to the
    // return URL, which already carries ?kapso=; read either separator.
    const params = new URLSearchParams(location.search.replace(/\?/g, "&"));
    const outcome = params.get("kapso");
    const startedFor = params.get("kapso_tenant");
    // Wait until the page shows the organization that started the setup.
    if (
      !outcome ||
      completedRef.current ||
      (startedFor && startedFor !== tenantId)
    ) {
      return;
    }
    completedRef.current = true;
    if (outcome === "connected") {
      completeSetup(params.get("phone_number_id"));
    } else {
      toast.error("החיבור ב־Kapso לא הושלם. אפשר לנסות שוב.");
    }
    navigate(location.pathname, { replace: true });
  }, [completeSetup, location.pathname, location.search, navigate, tenantId]);

  const busy = startMutation.isPending || completeMutation.isPending;

  return (
    <Card className="mb-6 border-sky-500/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Zap className="h-5 w-5 text-sky-600" />
          חיבור מהיר דרך Kapso
        </CardTitle>
        <CardDescription>
          חיבור מספר רשמי בלי אסימונים ובלי הגדרות במטא. Kapso מריצה את תהליך
          החיבור של מטא ומשלמת לה, ו־AIOS מקבלת את ההודעות ושולחת כרגיל.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={() => startMutation.mutate()} disabled={busy}>
          {busy && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
          {completeMutation.isPending ? "שומר את המספר…" : "חיבור דרך Kapso"}
        </Button>
      </CardContent>
    </Card>
  );
}

/** Calls kapso-whatsapp-connect and turns its error code into a Hebrew message. */
async function invokeKapsoConnect<T>(
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(
    "kapso-whatsapp-connect",
    { body },
  );
  if (!error && data) {
    return data;
  }
  const code =
    error instanceof FunctionsHttpError ? await errorCode(error) : "";
  throw new Error(
    KAPSO_ERRORS[code as KapsoConnectErrorCode] ??
      "החיבור דרך Kapso נכשל. נסו שוב.",
  );
}

/** The `error` code in a non-2xx answer's body, or "" when it has none. */
async function errorCode(error: FunctionsHttpError): Promise<string> {
  const response: Response = error.context;
  const payload: unknown = await response.json().catch((parseError) => {
    console.warn("[kapso] error answer is not JSON", parseError);
    return null;
  });
  return payload && typeof payload === "object" && "error" in payload
    ? String(payload.error)
    : "";
}
