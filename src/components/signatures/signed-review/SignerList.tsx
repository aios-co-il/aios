import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import type { Signer } from "./reviewTypes";

/** Each signer with their email, signing time and status. */
export function SignerList({ signers }: { signers: Array<Signer> }) {
  return (
    <>
      {signers.length === 0 ? (
        <p className="text-sm text-muted-foreground">אין חותמים</p>
      ) : (
        <div className="space-y-2">
          {signers.map((signer) => (
            <div
              key={signer.id}
              className="flex items-center justify-between gap-3 rounded-lg border p-3"
            >
              <div>
                <p className="text-sm font-medium">{signer.name}</p>
                <p className="text-xs text-muted-foreground">{signer.email}</p>
                {signer.signed_at && (
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(signer.signed_at), "dd/MM/yyyy HH:mm")}
                  </p>
                )}
              </div>
              <Badge
                className={
                  signer.status === "signed"
                    ? "bg-green-100 text-green-800"
                    : "bg-yellow-100 text-yellow-800"
                }
              >
                {signer.status === "signed"
                  ? "חתם"
                  : signer.status === "declined"
                    ? "סירב"
                    : "ממתין"}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
