import { useState } from "react";
import { Download } from "lucide-react";
import { useSignatureDocumentUrl } from "@/hooks/useSignatureDocumentUrl";
import { SignatureDocumentViewer } from "../SignatureDocumentViewer";
import { SignaturePageNavigation } from "../SignaturePageNavigation";
import { detectMediaKind } from "../signatureDocumentMedia";

/** A stored file: an open link, and page-by-page preview when it can be shown. */
export function FilePreview({
  label,
  path,
  forcePdf,
}: {
  label: string;
  path: string;
  forcePdf?: boolean;
}) {
  const { resolvedUrl, loading, error } = useSignatureDocumentUrl(path);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const kind = forcePdf ? "pdf" : detectMediaKind(path);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        {resolvedUrl && (
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            <Download className="h-4 w-4" />
            פתח
          </a>
        )}
      </div>
      {loading && (
        <p className="text-sm text-muted-foreground">טוען את הקובץ...</p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {resolvedUrl && kind !== "other" && (
        <>
          <SignaturePageNavigation
            page={page}
            count={pages}
            onChange={setPage}
          />
          <SignatureDocumentViewer
            fileUrl={resolvedUrl}
            mediaKind={kind}
            forcePdf={forcePdf || kind === "pdf"}
            page={page}
            onNumPagesChange={setPages}
            className="bg-white"
          />
        </>
      )}
      {resolvedUrl && kind === "other" && (
        <a
          href={resolvedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-primary underline"
        >
          {label}
        </a>
      )}
    </div>
  );
}
