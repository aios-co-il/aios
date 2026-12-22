import { CheckCircle, ChevronLeft, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fieldFillLabel } from "@/lib/signatureFieldGuide";
import type { SigningSession } from "./useSigningSession";

interface SigningActionBarProps {
  session: SigningSession;
  busy: boolean;
  signing: boolean;
  fileBlocked: boolean;
  onSign: () => void;
  onDecline: () => void;
}

/** The sticky bar: missing fields, the guide to the next field, progress, decline and sign. */
export function SigningActionBar({
  session,
  busy,
  signing,
  fileBlocked,
  onSign,
  onDecline,
}: SigningActionBarProps) {
  const { missingRequired, guideFieldId, nextFill, myFields, fieldValues } =
    session;
  return (
    <div className="sticky bottom-3 z-30 rounded-xl border bg-background/95 shadow-lg backdrop-blur-sm p-3 space-y-3">
      {session.showMissing && missingRequired.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-destructive">
            {missingRequired.length} שדות חסרים או שגויים — לחץ כדי לעבור אליהם
          </p>
          <div className="flex flex-wrap gap-1.5">
            {missingRequired.map((field) => (
              <Button
                key={field.id}
                type="button"
                size="sm"
                variant={guideFieldId === field.id ? "default" : "outline"}
                className="h-8"
                onClick={() => session.goToField(field)}
              >
                {fieldFillLabel(field)}
                <span className="text-xs opacity-70">
                  ע{field.position.page ?? 1}
                </span>
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={session.goToNextFill}
          disabled={!nextFill}
        >
          <ChevronLeft className="h-4 w-4" />
          {nextFill
            ? `קח אותי למילוי הבא · ${fieldFillLabel(nextFill)}`
            : "כל השדות מולאו"}
        </Button>
        <span className="text-xs text-muted-foreground">
          {myFields.filter((field) => fieldValues[field.id]?.trim()).length}/
          {myFields.length || 0} שדות
        </span>
      </div>
      <div className="flex gap-3 justify-center">
        <Button variant="destructive" onClick={onDecline} disabled={busy}>
          <XCircle className="h-4 w-4 ml-2" />
          סירוב
        </Button>
        <Button
          onClick={onSign}
          disabled={busy || fileBlocked}
          className="min-w-32"
        >
          <CheckCircle className="h-4 w-4 ml-2" />
          {signing ? "חותם..." : "חתום"}
        </Button>
      </div>
    </div>
  );
}
