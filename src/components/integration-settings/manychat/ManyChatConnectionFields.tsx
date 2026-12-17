import { CheckCircle2, XCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ManyChatIntegrationState } from "./useManyChatIntegration";

/** The webhook URL of one ManyChat line: events reach only its tenant. */
function webhookUrl(integrationId: string): string {
  return `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/manychat-webhook?integration=${integrationId}`;
}

/** Whether ManyChat is connected. */
function ConnectionStatus({ isActive }: { isActive: boolean }) {
  return (
    <div className="flex items-center gap-2 p-4 rounded-lg bg-muted">
      {isActive ? (
        <>
          <CheckCircle2 className="h-5 w-5 text-primary" />
          <span className="font-medium">ManyChat מחובר ופעיל</span>
        </>
      ) : (
        <>
          <XCircle className="h-5 w-5 text-muted-foreground" />
          <span className="font-medium text-muted-foreground">
            ManyChat לא מחובר
          </span>
        </>
      )}
    </div>
  );
}

/** Status, the API key input and the webhook URL to paste into ManyChat. */
export function ManyChatConnectionFields({
  state,
}: {
  state: ManyChatIntegrationState;
}) {
  return (
    <>
      <ConnectionStatus isActive={state.isActive} />
      <div className="space-y-2">
        <Label htmlFor="apiKey">API Key</Label>
        <Input
          id="apiKey"
          type="password"
          placeholder={
            state.apiTokenLast4
              ? `שמור (מסתיים ב-${state.apiTokenLast4})`
              : "הזן את ה-API Key מ-ManyChat"
          }
          value={state.apiKey}
          onChange={(e) => state.setApiKey(e.target.value)}
          disabled={state.isLoading}
        />
        <p className="text-sm text-muted-foreground">
          ניתן למצוא את ה-API Key ב-ManyChat → Settings → API
        </p>
      </div>
      <div className="space-y-2">
        <Label>Webhook URL</Label>
        {state.integration?.id ? (
          <>
            <div className="p-3 bg-muted rounded-lg font-mono text-sm break-all">
              {webhookUrl(String(state.integration.id))}
            </div>
            <p className="text-sm text-muted-foreground">
              העתק URL זה והגדר אותו ב-ManyChat → Flows → External Request
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            כתובת ה-Webhook תופיע אחרי שמירת ה-API Key
          </p>
        )}
      </div>
    </>
  );
}
