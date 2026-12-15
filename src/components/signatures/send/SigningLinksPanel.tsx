import { Check } from "lucide-react";
import type { SigningLinkResult } from "@/lib/signatureSend";
import { buildWhatsAppSignUrl } from "@/lib/signatureShare";
import { SigningLinkRow } from "./SigningLinkRow";

interface SigningLinksPanelProps {
  links: Array<SigningLinkResult>;
  phone: string;
  documentTitle: string | undefined;
  messageTitle: string | undefined;
}

/** The links prepared so far, which stay usable after any action. */
export function SigningLinksPanel({
  links,
  phone,
  documentTitle,
  messageTitle,
}: SigningLinksPanelProps) {
  const first = links[0];
  const showSigner =
    first &&
    buildWhatsAppSignUrl({
      phone: first.phone ?? phone,
      signingUrl: first.url,
      recipientName: first.name,
      documentTitle: messageTitle,
    });
  return (
    <div className="rounded-lg border border-green-200 bg-green-50/50 p-3 min-w-0">
      <p className="text-sm text-green-800 font-medium flex items-center gap-2">
        <Check className="h-4 w-4 shrink-0" />
        הקישור מוכן — אפשר להעתיק או לשלוח שוב בכל עת
      </p>
      {links.map((link) => (
        <SigningLinkRow
          key={link.url}
          link={link}
          phone={phone}
          documentTitle={documentTitle}
        />
      ))}
      {showSigner && (
        <p className="text-xs text-muted-foreground mt-1 truncate">
          חותם: {first.name}
        </p>
      )}
    </div>
  );
}
