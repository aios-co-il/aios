import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import SignatureContactPicker from "@/components/signatures/SignatureContactPicker";
import type { SignerState } from "./useSignerState";

interface SignerDetailsSectionProps {
  signer: SignerState;
  tenantId?: string | null;
}

/** The signer's name, email and phone, typed or picked from contacts. */
export function SignerDetailsSection({
  signer,
  tenantId,
}: SignerDetailsSectionProps) {
  const { busy, picked, clearPrepared } = signer;
  function edit(set: (value: string) => void, value: string) {
    set(value);
    clearPrepared();
  }

  return (
    <div className="space-y-3 rounded-lg border p-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">פרטי החותם</p>
        <SignatureContactPicker
          tenantId={tenantId}
          onSelect={(contact) => {
            signer.setPicked(contact);
            signer.setName(contact.name);
            signer.setEmail(contact.email);
            signer.setPhone(contact.phone || "");
            clearPrepared();
          }}
        />
      </div>
      {picked?.sourceLabel && (
        <p className="text-xs text-primary">{picked.sourceLabel}</p>
      )}
      <div className="space-y-2 min-w-0">
        <Label>שם</Label>
        <Input
          value={signer.name}
          onChange={(e) => edit(signer.setName, e.target.value)}
          disabled={!!busy}
          placeholder="שם החותם"
        />
      </div>
      <div className="space-y-2 min-w-0">
        <Label>אימייל</Label>
        <Input
          type="email"
          value={signer.email}
          onChange={(e) => edit(signer.setEmail, e.target.value)}
          disabled={!!busy}
          placeholder="email@example.com"
          dir="ltr"
          className="text-left min-w-0"
        />
      </div>
      <div className="space-y-2 min-w-0">
        <Label>טלפון (לוואטסאפ)</Label>
        <Input
          value={signer.phone}
          onChange={(e) => edit(signer.setPhone, e.target.value)}
          disabled={!!busy}
          placeholder="05..."
          dir="ltr"
          className="text-left min-w-0"
        />
      </div>
    </div>
  );
}
