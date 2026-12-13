import { AssociateSignature } from "./AssociateSignature";
import { FilePreview } from "./FilePreview";
import type { SignedDoc, Signer } from "./reviewTypes";
import { SignerList } from "./SignerList";

export function SignedSignatureReview({
  doc,
  signers,
  tenantId,
}: {
  doc: SignedDoc;
  signers: Array<Signer>;
  tenantId?: string | null;
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">מי חתם</p>
        <SignerList signers={signers} />
      </div>

      <AssociateSignature doc={doc} tenantId={tenantId} />

      <div className="space-y-2">
        <p className="text-sm font-medium">הקובץ החתום</p>
        {doc.signed_file_url ? (
          <FilePreview label="מסמך חתום" path={doc.signed_file_url} forcePdf />
        ) : (
          <p className="text-sm text-muted-foreground">
            הקובץ החתום עדיין נוצר. הרשימה תתעדכן בעוד רגע.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">המסמך המקורי</p>
        {doc.file_url ? (
          <FilePreview label="מסמך מקורי" path={doc.file_url} />
        ) : doc.content ? (
          <div className="whitespace-pre-wrap text-sm bg-muted/50 p-4 rounded-lg max-h-60 overflow-y-auto">
            {doc.content}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">אין מסמך מקורי</p>
        )}
      </div>
    </div>
  );
}
