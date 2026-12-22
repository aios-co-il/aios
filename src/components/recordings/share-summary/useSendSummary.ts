/** The share dialog's send: both channels, the outcome toasts, and the delivery record. */
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ReportDeliveryChannel } from "@/lib/reportDelivery";
import { useRecordReportDelivery } from "@/hooks/useRecordReportDelivery";
import type { ReportSenderChoicePick } from "@/components/report-sender/useReportSenderChoice";
import { ensureSummaryShareLink } from "../summaryShareLink";
import type { SummaryVersion } from "../SummaryVersionPicker";
import type { ShareableRecording } from "./shareableRecording";
import { shareByEmail, shareOnWhatsApp } from "./shareChannels";
import { stripPlaybackFromSummary } from "@/lib/summaryPlaybackMarkdown";
import { summaryHeader, summaryBody } from "./summaryMessage";

/** Everything the dialog's form holds at the moment of sending. */
export type SummarySendForm = {
  recording: ShareableRecording;
  tenantId: string;
  meetingName: string;
  meetingDate: string;
  version: SummaryVersion;
  summaryShort: string | null | undefined;
  includeLink: boolean;
  includeTranscript: boolean;
  sendWhatsApp: boolean;
  sendEmail: boolean;
  attachDocx: boolean;
  groupId: string;
  phone: string;
  pick: ReportSenderChoicePick;
  emailAddress: string;
  gmailFrom: string | null;
  messageText: string;
};

/** Returns the send handler and whether a send is running. */
export function useSendSummary(onOpenChange: (open: boolean) => void) {
  const [isSending, setIsSending] = useState(false);
  const recordDelivery = useRecordReportDelivery();

  async function sendChannels(
    form: SummarySendForm,
    sentChannels: Array<ReportDeliveryChannel>,
  ): Promise<boolean> {
    const { recording, tenantId } = form;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      throw new Error("Not authenticated");
    }
    const raw =
      form.version === "short" && form.summaryShort
        ? form.summaryShort
        : recording.summary_md;
    const chosen = stripPlaybackFromSummary(raw ?? "");
    const linkOnly = form.version === "link";
    const link =
      form.includeLink || linkOnly
        ? await ensureSummaryShareLink(
            tenantId,
            recording.id,
            form.includeTranscript,
          )
        : null;
    const share = {
      tenantId,
      recordingId: recording.id,
      clientId: recording.client_id,
      meetingName: form.meetingName,
      meetingDate: form.meetingDate,
      header: summaryHeader(form.meetingName, form.meetingDate),
      messageText: form.messageText,
      summaryText: summaryBody(form.version, chosen as string, link),
      docxUrl: form.attachDocx && !linkOnly ? recording.summary_file_url : null,
    };
    if (form.sendWhatsApp) {
      const to = { groupId: form.groupId, phone: form.phone, pick: form.pick };
      if (!(await shareOnWhatsApp(share, to))) {
        return false;
      }
      sentChannels.push("whatsapp");
    }
    if (form.sendEmail) {
      const to = {
        address: form.emailAddress,
        accessToken: session.access_token,
        gmailFrom: form.gmailFrom,
      };
      if (!(await shareByEmail(share, to))) {
        return false;
      }
      sentChannels.push("email");
    }
    return true;
  }

  async function handleSend(form: SummarySendForm) {
    const { recording } = form;
    if (!recording.summary_md) {
      toast.error("אין סיכום לשליחה — צור סיכום קודם");
      return;
    }
    if (!form.sendWhatsApp && !form.sendEmail) {
      toast.error("יש לבחור לפחות אמצעי שליחה אחד");
      return;
    }
    setIsSending(true);
    const sentChannels: Array<ReportDeliveryChannel> = [];
    try {
      if (await sendChannels(form, sentChannels)) {
        onOpenChange(false);
      } else {
        setIsSending(false);
      }
    } catch (error) {
      console.error("Error sending summary:", error);
      toast.error(
        "שגיאה בשליחת הסיכום: " + (error instanceof Error ? error.message : ""),
      );
    } finally {
      recordDelivery.mutate({
        tenantId: form.tenantId,
        clientId: recording.client_id,
        targetType: "meeting_summary",
        targetId: recording.id,
        title: form.meetingName,
        requested: { whatsapp: form.sendWhatsApp, email: form.sendEmail },
        sent: sentChannels,
        extraDetails: {
          meeting_date: form.meetingDate || null,
          recording_id: recording.id,
          summary_version: form.version,
          share_link: form.includeLink || form.version === "link",
        },
      });
      setIsSending(false);
    }
  }

  return { isSending, handleSend };
}
