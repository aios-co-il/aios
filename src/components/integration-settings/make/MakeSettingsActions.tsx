import { Check, Loader2, RefreshCw, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { MakeIntegrationState } from "./useMakeIntegration";
import { useMakeSettingsActions } from "./useMakeSettingsActions";

/** The icon of an action button, a spinner while it runs. */
function PendingIcon({
  pending,
  icon: Icon,
}: {
  pending: boolean;
  icon: LucideIcon;
}) {
  return pending ? (
    <Loader2 className="h-4 w-4 animate-spin ml-2" />
  ) : (
    <Icon className="h-4 w-4 ml-2" />
  );
}

/** Wrap the buttons in their row. */
function Row({ children }: { children: ReactNode }) {
  return <div className="flex gap-3 pt-4">{children}</div>;
}

/** Test, save and disconnect buttons. */
export function MakeSettingsActions({
  state,
}: {
  state: MakeIntegrationState;
}) {
  const { testConnection, save, disconnect } = useMakeSettingsActions(state);
  const missing =
    (!state.credentials.apiToken && !state.hasSavedToken) ||
    !state.credentials.teamId;

  return (
    <Row>
      <Button
        onClick={() => testConnection.mutate()}
        disabled={missing || testConnection.isPending}
        variant="outline"
      >
        <PendingIcon pending={testConnection.isPending} icon={RefreshCw} />
        בדוק חיבור
      </Button>
      <Button
        onClick={() => save.mutate()}
        disabled={missing || save.isPending}
      >
        <PendingIcon pending={save.isPending} icon={Check} />
        שמור הגדרות
      </Button>
      {state.isConnected && (
        <Button
          variant="destructive"
          onClick={() => disconnect.mutate()}
          disabled={disconnect.isPending}
        >
          <PendingIcon pending={disconnect.isPending} icon={X} />
          נתק
        </Button>
      )}
    </Row>
  );
}
