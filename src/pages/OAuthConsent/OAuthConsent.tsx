import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { authPathReturningTo } from "@/lib/authReturnPath";
import { Card } from "@/components/ui/card";
import { ConsentBody, type ConsentState } from "./ConsentBody";
import {
  approveConsent,
  type ConsentScope,
  denyConsent,
  loadConsentRequest,
  loadConsentTenants,
} from "./oauthConsent";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Loads the request and the user's orgs; a signed-out visitor goes to sign in and comes back. */
async function loadConsent(
  authorizationId: string,
  goToSignIn: (path: string) => void,
): Promise<ConsentState | null> {
  if (!authorizationId) {
    return { step: "error", message: "חסר מזהה בקשה" };
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    goToSignIn(
      authPathReturningTo(
        `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`,
      ),
    );
    return null;
  }
  const request = await loadConsentRequest(authorizationId);
  if (request.kind === "redirect") {
    window.location.assign(request.url);
    return null;
  }
  const tenants = await loadConsentTenants();
  return { step: "ready", details: request.details, tenants };
}

/**
 * /oauth/consent: AIOS's OAuth 2.1 consent screen (Supabase Auth sends the user here with
 * authorization_id). The user picks the org and scope their Claude connection gets; only
 * Claude redirect hosts can be approved.
 */
export default function OAuthConsent() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const authorizationId = params.get("authorization_id") ?? "";
  const [state, setState] = useState<ConsentState>({ step: "loading" });
  const [tenantId, setTenantId] = useState("");
  const [scope, setScope] = useState<ConsentScope>("read");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadConsent(authorizationId, (path) => navigate(path, { replace: true }))
      .then((next) => {
        if (cancelled || !next) {
          return;
        }
        if (next.step === "ready") {
          setTenantId(next.tenants[0]?.tenant_id ?? "");
        }
        setState(next);
      })
      .catch((error: unknown) => {
        console.error("[oauth-consent] load failed", error);
        if (!cancelled) {
          setState({ step: "error", message: errorText(error) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authorizationId, navigate]);

  async function decide(approve: boolean) {
    if (state.step !== "ready") {
      return;
    }
    setBusy(true);
    try {
      const url = approve
        ? await approveConsent(state.details, tenantId, scope)
        : await denyConsent(state.details.authorization_id);
      window.location.assign(url);
    } catch (error) {
      console.error("[oauth-consent] decision failed", error);
      setState({ step: "error", message: errorText(error) });
      setBusy(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center bg-background p-4"
    >
      <Card className="w-full max-w-md">
        <ConsentBody
          state={state}
          tenantId={tenantId}
          scope={scope}
          busy={busy}
          onTenant={setTenantId}
          onScope={setScope}
          onDecide={decide}
        />
      </Card>
    </div>
  );
}
