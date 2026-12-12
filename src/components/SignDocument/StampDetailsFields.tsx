import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sanitizeFieldInput } from "@/lib/signatureFieldValidation";
import type { SignatureDraft } from "./useSignatureDraft";

/** Company name and number printed in the stamp beside the signature. */
export function StampDetailsFields({ draft }: { draft: SignatureDraft }) {
  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor="stamp-company-name">שם חברה</Label>
        <Input
          id="stamp-company-name"
          value={draft.draftCompanyName}
          onChange={(event) => draft.setDraftCompanyName(event.target.value)}
          required
        />
      </div>
      <div>
        <Label htmlFor="stamp-company-id">ח.פ / ת.ז</Label>
        <Input
          id="stamp-company-id"
          value={draft.draftCompanyId}
          onChange={(event) =>
            draft.setDraftCompanyId(
              sanitizeFieldInput("id_number", event.target.value),
            )
          }
          inputMode="numeric"
          dir="ltr"
          required
        />
      </div>
    </div>
  );
}
