import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  copyFirstSigningLink,
  type SigningLinkResult,
} from "@/lib/signatureSend";
import { buildWhatsAppSignUrl } from "@/lib/signatureShare";

interface SigningLinkRowProps {
  link: SigningLinkResult;
  phone: string;
  documentTitle: string | undefined;
}

/** One prepared link: the URL, a copy button, and open-to-sign and WhatsApp links. */
export function SigningLinkRow({
  link,
  phone,
  documentTitle,
}: SigningLinkRowProps) {
  const whatsappUrl = buildWhatsAppSignUrl({
    phone,
    signingUrl: link.url,
    recipientName: link.name,
    documentTitle,
  });
  return (
    <div className="mt-3 space-y-2">
      <p className="text-sm">{link.name}</p>
      <Input
        value={link.url}
        readOnly
        dir="ltr"
        aria-label="קישור לחתימה"
        onFocus={(event) => event.target.select()}
      />
      <div className="flex gap-3 items-center text-sm">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            copyFirstSigningLink([link]).then(
              () => toast.success("הקישור הועתק"),
              () => toast.error("סמן והעתק את הקישור מהשדה"),
            );
          }}
        >
          העתקה
        </Button>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          פתח לחתימה
        </a>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-green-700 underline"
          >
            פתח וואטסאפ
          </a>
        )}
      </div>
    </div>
  );
}
