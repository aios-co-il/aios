import { format } from "date-fns";
import { Download, FolderCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SignatureLinkShareButtons } from "@/components/signatures/SignatureLinkShareButtons";
import { statusLabels } from "./leadSignatureTypes";
import { downloadSigned, getSigningUrl } from "./signedDocumentLinks";
import type { LeadSignatureDocument } from "./useSignatureDocumentQueries";

interface LeadDocumentRowProps {
  doc: LeadSignatureDocument;
  phone?: string | null;
  recipientName: string;
}

type RecipientRow = { sign_token?: string; name?: string; status?: string };

export function LeadDocumentRow({
  doc,
  phone,
  recipientName,
}: LeadDocumentRowProps) {
  const st = statusLabels[doc.status] || statusLabels.draft;
  const pendingRecipient = (
    doc.signature_recipients as Array<RecipientRow> | undefined
  )?.find((r) => r.status === "pending" && r.sign_token);
  const signingUrl = pendingRecipient?.sign_token
    ? getSigningUrl(pendingRecipient.sign_token)
    : null;

  return (
    <div className="flex items-center justify-between gap-2 p-2 border rounded-lg bg-muted/30 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{doc.title}</p>
        <p className="text-xs text-muted-foreground">
          {format(new Date(doc.created_at!), "dd/MM/yy HH:mm")}
        </p>
        {signingUrl && (
          <div className="mt-2">
            <SignatureLinkShareButtons
              size="sm"
              signingUrl={signingUrl}
              phone={phone}
              recipientName={pendingRecipient?.name || recipientName}
              documentTitle={doc.title}
            />
          </div>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <Badge className={st.color}>{st.label}</Badge>
        {doc.status === "completed" && doc.signed_file_url && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => downloadSigned(doc)}
            title="הורד PDF חתום"
          >
            <Download className="h-4 w-4" />
          </Button>
        )}
        {doc.saved_to_entity_at && (
          <span title="נשמר בתיק הליד">
            <FolderCheck className="h-4 w-4 text-green-600" />
          </span>
        )}
      </div>
    </div>
  );
}
