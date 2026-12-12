import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SignatureCanvas } from "@/components/signatures/SignatureCanvas";
import { StampDetailsFields } from "./StampDetailsFields";
import type { SigningSession } from "./useSigningSession";

/** The signature pad, with company details when the field is a stamped signature. */
export function SignatureDialog({ session }: { session: SigningSession }) {
  const { draft, editingStamp } = session;
  return (
    <Dialog
      open={draft.activeSignatureId !== null}
      onOpenChange={(open) => {
        if (!open) {
          draft.setActiveSignatureId(null);
        }
      }}
    >
      <DialogContent
        dir="rtl"
        className="max-w-lg max-h-[90dvh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>{editingStamp ? "חתימה עם חותמת" : "חתימה"}</DialogTitle>
          <DialogDescription>
            {editingStamp
              ? "בדוק את פרטי החברה, השלם במידת הצורך וצייר את חתימתך."
              : "צייר את חתימתך באזור למטה ואשר כדי להוסיף אותה למסמך."}
          </DialogDescription>
        </DialogHeader>
        {editingStamp && <StampDetailsFields draft={draft} />}
        <div className="relative border-2 border-dashed rounded-lg bg-white overflow-hidden">
          {editingStamp && (
            <div className="absolute inset-0 grid content-center text-center text-gray-400 opacity-60 pointer-events-none select-none">
              <div className="text-xl font-bold">{draft.draftCompanyName}</div>
              <div>ח.פ / ת.ז {draft.draftCompanyId}</div>
            </div>
          )}
          <div className="relative">
            <SignatureCanvas
              value={draft.draftSignature}
              onChange={draft.setDraftSignature}
            />
          </div>
        </div>
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => draft.setDraftSignature("")}
          >
            <Eraser className="h-4 w-4 ml-1" />
            נקה חתימה
          </Button>
          <Button
            type="button"
            onClick={session.saveSignature}
            disabled={
              !draft.draftSignature ||
              (editingStamp &&
                (!draft.draftCompanyName.trim() ||
                  !draft.draftCompanyId.trim()))
            }
          >
            אישור והוספה למסמך
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
