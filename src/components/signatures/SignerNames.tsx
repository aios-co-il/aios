import { CheckCircle } from "lucide-react";

/** A document recipient as the signatures list loads it. */
type Signer = { name: string | null; signed_at: string | null };

/** The recipients of one signature document, with a mark beside each who signed. */
export function SignerNames({ signers }: { signers: Array<Signer> | null }) {
  const named = (signers ?? []).filter((signer) => signer.name);
  if (named.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="space-y-0.5">
      {named.map((signer, index) => (
        <div key={index} className="flex items-center gap-1 text-sm">
          {signer.signed_at && (
            <CheckCircle className="h-3 w-3 text-green-600" aria-label="חתם" />
          )}
          {signer.name}
        </div>
      ))}
    </div>
  );
}
