import { SignatureDocumentViewer } from "@/components/signatures/SignatureDocumentViewer";
import { SignaturePageNavigation } from "@/components/signatures/SignaturePageNavigation";
import { detectMediaKind } from "@/components/signatures/signatureDocumentMedia";
import { OverlayField } from "./OverlayField";
import { SignatureOverlayButton } from "./SignatureOverlayButton";
import { LEGACY_SIGNATURE } from "./signingTypes";
import type { SigningSession } from "./useSigningSession";

interface DocumentPagesProps {
  session: SigningSession;
  fileUrl: string;
  documentType: string;
  signedUrl: string | null | undefined;
  fileError: string | undefined;
}

/** The uploaded file, page by page, with this signer's fields placed on it. */
export function DocumentPages({
  session,
  fileUrl,
  documentType,
  signedUrl,
  fileError,
}: DocumentPagesProps) {
  const { currentPage, numPages, signaturePosition } = session;
  const navigation = (
    <SignaturePageNavigation
      page={currentPage}
      count={numPages}
      onChange={session.goToPage}
    />
  );
  return (
    <>
      {navigation}
      {signedUrl ? (
        <SignatureDocumentViewer
          fileUrl={signedUrl}
          mediaKind={detectMediaKind(fileUrl)}
          forcePdf={
            !/\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(fileUrl) &&
            documentType === "uploaded"
          }
          page={currentPage}
          onNumPagesChange={session.setNumPages}
          onHeightChange={session.setDocContainerHeight}
          className="bg-white"
        >
          {session.pageFields.map((field) => (
            <OverlayField key={field.id} session={session} field={field} />
          ))}
          {session.legacyOnCurrentPage && signaturePosition && (
            <SignatureOverlayButton
              key={LEGACY_SIGNATURE}
              session={session}
              id={LEGACY_SIGNATURE}
              position={signaturePosition}
            />
          )}
        </SignatureDocumentViewer>
      ) : (
        <p className="py-8 text-center text-destructive">
          {fileError || "לא ניתן לטעון את הקובץ. רענן את העמוד או פנה לשולח."}
        </p>
      )}
      {navigation}
    </>
  );
}
