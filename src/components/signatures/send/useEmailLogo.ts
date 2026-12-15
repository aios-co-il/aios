import { useEffect, useRef, useState } from "react";

interface EmailLogoInput {
  open: boolean;
  documentId: string | undefined;
  brandLogo: string | null | undefined;
  savedLogo: string | null | undefined;
}

/** The email logo: the saved or brand logo until the sender picks one. */
export function useEmailLogo({
  open,
  documentId,
  brandLogo,
  savedLogo,
}: EmailLogoInput) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const logoChoice = useRef<"auto" | "manual">("auto");

  useEffect(() => {
    if (!open) {
      setLogoUrl(null);
      logoChoice.current = "auto";
    }
  }, [open]);

  useEffect(() => {
    if (!open || logoChoice.current === "manual") {
      return;
    }
    setLogoUrl(savedLogo || brandLogo || null);
  }, [open, documentId, brandLogo, savedLogo]);

  function chooseLogo(url: string | null) {
    logoChoice.current = "manual";
    setLogoUrl(url);
  }

  /** What to send: a manual "no logo" stays null, otherwise the server may fill it. */
  function logoForSend() {
    return logoChoice.current === "manual" ? logoUrl : (logoUrl ?? undefined);
  }

  return { logoUrl, chooseLogo, logoForSend };
}
