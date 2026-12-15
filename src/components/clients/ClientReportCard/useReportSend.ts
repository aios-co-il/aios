import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useRecordReportDelivery } from "@/hooks/useRecordReportDelivery";
import { useTenantPath } from "@/hooks/useTenantPath";
import { deliverReport } from "./deliverReport";
import { reportSendCopy, type ReportTarget } from "./reportSendKinds";
import {
  captureOrNull,
  formProblem,
  shownDestination,
} from "./reportSendChecks";
import { toastChannelResult } from "./reportSendToasts";
import type { ReportSendForm } from "./useReportSendForm";

/** Where a send stands: photographing the summary, then delivering it. */
export type SendPhase = "idle" | "capturing" | "sending";

type Options = {
  target: ReportTarget;
  tenantId: string;
  clientId: string;
  clientName: string | null;
  form: ReportSendForm;
  /** The share link the caption and email point to; the capture renders it too. */
  shareUrl: string | null;
  /** Photographs the summary at the window picked in the card. */
  capture: () => Promise<Blob>;
};

/**
 * Sends the report from the client card: checks the form, fixes the shown
 * destination, photographs the summary once, delivers it on each chosen
 * channel on its own and records the channels that went out.
 */
export function useReportSend(options: Options) {
  const { target, tenantId, clientId, form } = options;
  const recordDelivery = useRecordReportDelivery();
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const [phase, setPhase] = useState<SendPhase>("idle");
  const copy = reportSendCopy(target);

  /** Runs the send; every outcome is told in a toast. */
  async function send() {
    const problem = formProblem(form, options.shareUrl);
    if (problem || !options.shareUrl) {
      toast.error(problem ?? "אין קישור שיתוף פעיל");
      return;
    }
    const shareUrl = options.shareUrl;
    const destination = shownDestination(form, copy, options.clientName);
    setPhase("capturing");
    try {
      const image = await captureOrNull(options.capture);
      if (!image) {
        return;
      }
      setPhase("sending");
      const results = await deliverReport({
        copy,
        target,
        tenantId,
        clientId,
        clientName: options.clientName,
        shareUrl,
        image,
        destination,
      });
      results.forEach((result) =>
        toastChannelResult(result, copy, () =>
          navigate(buildPath("/gmail-settings")),
        ),
      );
      recordDelivery.mutate({
        tenantId,
        clientId,
        targetType: target.kind,
        targetId: target.id,
        title: target.name,
        shareUrl,
        requested: {
          whatsapp: !!destination.whatsApp,
          email: !!destination.email,
        },
        sent: results.flatMap((result) => (result.ok ? [result.channel] : [])),
        emailRecipients: destination.email?.recipients ?? [],
      });
    } finally {
      setPhase("idle");
    }
  }

  return { send, phase };
}
