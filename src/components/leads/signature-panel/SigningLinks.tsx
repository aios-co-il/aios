import { SignatureLinkShareButtons } from "@/components/signatures/SignatureLinkShareButtons";
import type { SigningLink } from "./leadSignatureTypes";

interface SigningLinksProps {
  links: Array<SigningLink>;
  phone?: string | null;
  recipientName: string;
  documentTitle: string;
}

export function SigningLinks({
  links,
  phone,
  recipientName,
  documentTitle,
}: SigningLinksProps) {
  if (links.length === 0) {
    return null;
  }
  return (
    <div className="rounded-lg border bg-card p-3 space-y-3 min-w-0 overflow-hidden">
      <p className="text-sm font-medium">הקישור לחתימה מוכן</p>
      {links.map((link) => (
        <div key={link.url} className="space-y-2 min-w-0">
          <SignatureLinkShareButtons
            size="sm"
            signingUrl={link.url}
            phone={phone}
            recipientName={link.name || recipientName}
            documentTitle={documentTitle.trim() || undefined}
          />
        </div>
      ))}
    </div>
  );
}
