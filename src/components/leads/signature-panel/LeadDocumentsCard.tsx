import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadDocumentRow } from "./LeadDocumentRow";
import type { LeadSignatureDocument } from "./useSignatureDocumentQueries";

interface LeadDocumentsCardProps {
  documents: Array<LeadSignatureDocument>;
  phone?: string | null;
  recipientName: string;
}

/** Documents already sent to this lead, with their status and signing links. */
export function LeadDocumentsCard({
  documents,
  phone,
  recipientName,
}: LeadDocumentsCardProps) {
  if (documents.length === 0) {
    return null;
  }
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">מסמכים שנשלחו לליד</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {documents.map((doc) => (
          <LeadDocumentRow
            key={doc.id}
            doc={doc}
            phone={phone}
            recipientName={recipientName}
          />
        ))}
        <p className="text-xs text-muted-foreground pt-1">
          מסמך חתום נשמר אוטומטית בטאב קבצים אחרי השלמת החתימה.
        </p>
      </CardContent>
    </Card>
  );
}
