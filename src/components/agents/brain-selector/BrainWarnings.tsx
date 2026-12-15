import { Button } from "@/components/ui/button";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { FAMILY_LABEL } from "./brainModels";

/** The current engine's provider has no API key. */
export function ProviderNotConnected({
  family,
  onManageKeys,
}: {
  family: string;
  onManageKeys: () => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>
        ספק {FAMILY_LABEL[family] ?? family} לא מחובר —{" "}
        <button
          type="button"
          className="underline hover:no-underline font-medium"
          onClick={onManageKeys}
        >
          חבר מפתח API
        </button>
      </span>
    </div>
  );
}

/** No AI provider has a key at all. */
export function NoProviders({ onManageKeys }: { onManageKeys: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-md bg-muted/60 border px-3 py-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
        <span>לא מחובר אף ספק AI. חבר מפתח API כדי לבחור מוח.</span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 text-xs gap-1"
        onClick={onManageKeys}
      >
        <ExternalLink className="h-3 w-3" />
        חבר
      </Button>
    </div>
  );
}
