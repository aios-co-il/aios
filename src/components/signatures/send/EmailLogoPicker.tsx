import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MAX_LOGO_BYTES, uploadSignatureLogo } from "./uploadSignatureLogo";

interface EmailLogoPickerProps {
  logoUrl: string | null;
  brandLogo: string | null | undefined;
  tenantId?: string | null;
  disabled: boolean;
  onChoose: (url: string | null) => void;
}

/** Shows the email logo and lets the sender drop it, use the brand logo or upload one. */
export function EmailLogoPicker({
  logoUrl,
  brandLogo,
  tenantId,
  disabled,
  onChoose,
}: EmailLogoPickerProps) {
  const [uploadingLogo, setUploadingLogo] = useState(false);

  async function upload(file: File | undefined) {
    if (!file || !tenantId) {
      return;
    }
    if (!file.type.startsWith("image/") || file.size > MAX_LOGO_BYTES) {
      toast.error("יש להעלות תמונה עד 2MB");
      return;
    }
    setUploadingLogo(true);
    try {
      onChoose(await uploadSignatureLogo(tenantId, file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "העלאת הלוגו נכשלה");
    } finally {
      setUploadingLogo(false);
    }
  }

  return (
    <>
      <p className="text-sm font-medium">לוגו במייל</p>
      {logoUrl ? (
        <div className="flex items-center gap-3">
          <img
            src={logoUrl}
            alt=""
            className="h-12 max-w-[140px] object-contain bg-white border rounded"
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChoose(null)}
          >
            <X className="h-4 w-4" />
            בלי לוגו
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">המייל יישלח בלי לוגו</p>
      )}
      <div className="flex flex-wrap gap-2">
        {brandLogo && logoUrl !== brandLogo && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() => onChoose(brandLogo)}
          >
            לוגו המותג
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || uploadingLogo || !tenantId}
          onClick={() =>
            document.getElementById("signature-email-logo")?.click()
          }
        >
          <ImagePlus className="h-4 w-4" />
          {uploadingLogo ? "מעלה..." : "בחר לוגו"}
        </Button>
        <input
          id="signature-email-logo"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void upload(file);
          }}
        />
      </div>
    </>
  );
}
