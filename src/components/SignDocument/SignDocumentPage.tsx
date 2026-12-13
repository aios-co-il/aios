import { useParams } from "react-router-dom";
import { FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DocumentPages } from "./DocumentPages";
import { InlineFieldList } from "./InlineFieldList";
import { SignatureDialog } from "./SignatureDialog";
import { SigningActionBar } from "./SigningActionBar";
import { signingStatusText, signingTerminal } from "./signingStatus";
import { SigningStatusCard } from "./SigningStatusCard";
import { useSigningRecipient } from "./useSigningRecipient";
import { useSigningSession } from "./useSigningSession";
import { useSigningSubmit } from "./useSigningSubmit";

/** The public page where a recipient fills and signs a document from their link. */
export default function SignDocumentPage() {
  const { token } = useParams<{ token: string }>();
  const { data, isLoading, isError, error } = useSigningRecipient(token);
  const recipient = data?.recipient;
  const doc = recipient?.signature_documents;
  const session = useSigningSession(recipient, token);
  const fileBlocked = !!doc?.file_url && !data?.fileUrl;
  const submit = useSigningSubmit(session, token, fileBlocked);

  const terminal = signingTerminal(session.outcome, recipient);
  const unavailable =
    doc && !["pending", "partially_signed"].includes(doc.status);
  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center" dir="rtl">
        טוען מסמך...
      </div>
    );
  }
  if (isError || !recipient || terminal || unavailable) {
    const { title, message } = signingStatusText(
      isError,
      error,
      recipient,
      terminal,
    );
    return (
      <SigningStatusCard
        signed={terminal === "signed"}
        title={title}
        message={message}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background p-3 md:p-8" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-1">חתימה דיגיטלית</h1>
          <p className="text-muted-foreground">
            שלום {recipient.name}, אנא מלא את השדות וחתום על המסמך
          </p>
        </div>
        <Card ref={session.documentTop} className="scroll-mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {doc?.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-2 sm:p-4">
            {doc?.file_url ? (
              <DocumentPages
                session={session}
                fileUrl={doc.file_url}
                documentType={doc.document_type}
                signedUrl={data?.fileUrl}
                fileError={data?.fileError}
              />
            ) : (
              <div className="whitespace-pre-wrap text-sm bg-muted/50 p-4 rounded-lg border">
                {doc?.content}
              </div>
            )}
            {(!doc?.file_url ||
              (!session.hasSignatureFields && !session.signaturePosition)) && (
              <InlineFieldList session={session} withFields={!doc?.file_url} />
            )}
          </CardContent>
        </Card>
        <SigningActionBar
          session={session}
          busy={submit.busy}
          signing={submit.signing}
          fileBlocked={fileBlocked}
          onSign={submit.trySign}
          onDecline={submit.decline}
        />
        <SignatureDialog session={session} />
      </div>
    </div>
  );
}
