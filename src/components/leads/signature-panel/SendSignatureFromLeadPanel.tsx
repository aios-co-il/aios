import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileSignature } from "lucide-react";
import { useTenantPath } from "@/hooks/useTenantPath";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ContactWarnings } from "./ContactWarnings";
import { LeadDocumentsCard } from "./LeadDocumentsCard";
import { LeadSignatureDialog } from "./LeadSignatureDialog";
import { RecipientSummary } from "./RecipientSummary";
import { SaveDocumentForm } from "./SaveDocumentForm";
import { SendActions } from "./SendActions";
import { SigningLinks } from "./SigningLinks";
import { SourceDocumentPicker } from "./SourceDocumentPicker";
import type { LeadContact, SigningLink } from "./leadSignatureTypes";
import { useSaveSignatureDocument } from "./useSaveSignatureDocument";
import {
  useLeadSignatureDocuments,
  useSignatureSourceDocuments,
} from "./useSignatureDocumentQueries";

interface SendSignatureFromLeadPanelProps {
  lead: LeadContact;
  tenantId: string | null | undefined;
}

export function SendSignatureFromLeadPanel({
  lead,
  tenantId,
}: SendSignatureFromLeadPanelProps) {
  const { buildPath } = useTenantPath();
  const { userId } = useCurrentUser();
  const queryClient = useQueryClient();
  const [sourceDocId, setSourceDocId] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [lastLinks, setLastLinks] = useState<Array<SigningLink>>([]);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);

  const recipientName = lead.contact_name || lead.company_name || "";
  const recipientEmail = lead.email || "";
  const canSend = !!sourceDocId;

  const {
    data: sourceDocuments = [],
    isLoading: loadingSources,
    refetch: refetchSources,
  } = useSignatureSourceDocuments(tenantId);
  const selectedSourceDoc = sourceDocuments.find((d) => d.id === sourceDocId);
  const { data: leadDocuments = [], refetch: refetchDocs } =
    useLeadSignatureDocuments(tenantId, lead.id);

  const saveDocMutation = useSaveSignatureDocument({
    tenantId,
    userId,
    uploadFile,
    newDocTitle,
    onSaved: (docId) => {
      setSourceDocId(docId);
      setUploadFile(null);
      refetchSources();
    },
  });

  return (
    <div className="space-y-4" dir="rtl">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileSignature className="h-4 w-4" />
            שמירה ושליחה לחתימה
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RecipientSummary
            recipientName={recipientName}
            recipientEmail={recipientEmail}
            phone={lead.phone}
          />
          <SaveDocumentForm
            companyName={lead.company_name}
            newDocTitle={newDocTitle}
            onTitleChange={setNewDocTitle}
            uploadFile={uploadFile}
            onFileChange={setUploadFile}
            isSaving={saveDocMutation.isPending}
            onSave={() => saveDocMutation.mutate()}
          />
          <ContactWarnings recipientEmail={recipientEmail} phone={lead.phone} />
          <SourceDocumentPicker
            sourceDocId={sourceDocId}
            onChange={setSourceDocId}
            loading={loadingSources}
            documents={sourceDocuments}
          />
          <div className="space-y-2">
            <Label>כותרת לשליחה (אופציונלי)</Label>
            <Input
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              placeholder="כותרת שתופיע במייל לחותם..."
            />
          </div>
          <SendActions
            sourceDocId={sourceDocId}
            canSend={canSend}
            buildPath={buildPath}
            onSend={() => setSendDialogOpen(true)}
          />
          <SigningLinks
            links={lastLinks}
            phone={lead.phone}
            recipientName={recipientName}
            documentTitle={documentTitle}
          />
        </CardContent>
      </Card>
      <LeadDocumentsCard
        documents={leadDocuments}
        phone={lead.phone}
        recipientName={recipientName}
      />
      <LeadSignatureDialog
        open={sendDialogOpen}
        onOpenChange={setSendDialogOpen}
        sourceDoc={selectedSourceDoc}
        tenantId={tenantId}
        lead={lead}
        recipientName={recipientName}
        recipientEmail={recipientEmail}
        documentTitle={documentTitle}
        onSent={(links) => {
          setLastLinks(links);
          refetchDocs();
          queryClient.invalidateQueries({
            queryKey: ["lead-detail", tenantId, lead.id],
          });
        }}
      />
    </div>
  );
}
