import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

import {
  loadSignatureEmailSettings,
  resolveSignatureEmailLogo,
} from "./email-settings.ts";
import { RESEND_API_KEY, sendSignatureEmail } from "./resend.ts";

/** After signing, mail the signed PDF to the sender and to each signer. */
export async function emailSignedDocumentCopies(
  supabase: SupabaseClient,
  opts: {
    tenantId: string;
    title: string;
    createdBy: string;
    pdfBytes: Uint8Array;
    recipients: Array<{ name: string; email: string }>;
  },
): Promise<void> {
  if (!RESEND_API_KEY) {
    console.warn(
      "[signature] signed copy email skipped: resend_not_configured",
    );
    return;
  }

  const logoUrl = await resolveSignatureEmailLogo(
    supabase,
    opts.tenantId,
    undefined,
  );
  const emailSettings = await loadSignatureEmailSettings(
    supabase,
    opts.tenantId,
  );
  const { data: sender } = await supabase
    .from("profiles")
    .select("email, full_name")
    .eq("id", opts.createdBy)
    .maybeSingle();

  const attachment = {
    filename: signedPdfFileName(opts.title),
    content: pdfBytesToBase64(opts.pdfBytes),
  };
  const sentTo = new Set<string>();

  /** Sends one copy, once per address and never to a placeholder address. */
  async function send(
    to: string,
    name: string,
    headline: string,
    body: string,
  ) {
    const key = to.toLowerCase();
    if (sentTo.has(key) || !isDeliverableEmail(to)) {
      return;
    }
    sentTo.add(key);
    const res = await sendSignatureEmail({
      to,
      subject: headline,
      html: {
        recipientName: name,
        documentTitle: opts.title,
        signingUrl: "",
        logoUrl,
        headline,
        bodyText: body,
        colors: emailSettings,
      },
      files: [attachment],
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      console.error("[signature] signed copy email failed", to, json);
    }
  }

  for (const recipient of opts.recipients) {
    await send(
      recipient.email,
      recipient.name,
      `המסמך נחתם: ${opts.title}`,
      `המסמך "${opts.title}" נחתם. הקובץ החתום מצורף למייל זה.`,
    );
  }

  if (sender?.email) {
    await send(
      sender.email,
      sender.full_name || "שלום",
      `נחתם: ${opts.title}`,
      `המסמך "${opts.title}" נחתם. הקובץ החתום מצורף למייל זה.`,
    );
  }
}

/** The attachment name: the title without characters files cannot hold. */
function signedPdfFileName(title: string): string {
  return `${
    title
      .replace(/[\\/:*?"<>|]/g, "")
      .trim()
      .slice(0, 80) || "signed"
  }.pdf`;
}

/** Base64 of the PDF, encoded in chunks to stay under the call stack limit. */
function pdfBytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** A real address, not the placeholder given to signers without email. */
function isDeliverableEmail(email: string | null | undefined): email is string {
  return !!email && email.includes("@") && !email.endsWith("@sign.aios.local");
}
