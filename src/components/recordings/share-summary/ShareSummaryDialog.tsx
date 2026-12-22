import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useReportSenderChoice } from "@/components/report-sender/useReportSenderChoice";
import { useSummaryShort } from "../summaryShareLink";
import {
  SummaryVersionPicker,
  type SummaryVersion,
} from "../SummaryVersionPicker";
import type { ShareableRecording } from "./shareableRecording";
import { useShareTargets } from "./useShareTargets";
import { useSendSummary } from "./useSendSummary";
import { ChannelChoice } from "./ChannelChoice";
import { WhatsAppTargetFields } from "./WhatsAppTargetFields";
import { EmailTargetFields } from "./EmailTargetFields";
import { MessageAndSend } from "./MessageAndSend";

export type { ShareableRecording } from "./shareableRecording";

interface ShareSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: ShareableRecording;
  tenantId: string;
}

/** Sends a meeting summary to the client's WhatsApp group or phone and by email. */
export function ShareSummaryDialog({
  open,
  onOpenChange,
  recording,
  tenantId,
}: ShareSummaryDialogProps) {
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [sendEmail, setSendEmail] = useState(false);
  const [attachDocx, setAttachDocx] = useState(true);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const waSender = useReportSenderChoice(tenantId);
  const [directPhone, setDirectPhone] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [emailSender, setEmailSender] = useState<"aios" | "gmail">("aios");
  const [messageText, setMessageText] = useState("");
  const { isSending, handleSend } = useSendSummary(onOpenChange);
  const { data: summaryShort } = useSummaryShort(recording.id, open);
  // Until someone picks a version, the short one is used when there is one.
  const [pickedVersion, setPickedVersion] = useState<SummaryVersion | null>(
    null,
  );
  const version = pickedVersion ?? (summaryShort ? "short" : "full");
  const [includeLink, setIncludeLink] = useState(true);
  const [includeTranscript, setIncludeTranscript] = useState(false);

  const meetingName = recording.meeting_topic || "פגישה";
  const meetingDate = recording.start_time
    ? new Date(recording.start_time).toLocaleDateString("he-IL")
    : "";

  const { client, groups, gmailToken } = useShareTargets(
    recording.client_id,
    tenantId,
    open,
    { setDirectPhone, setEmailAddress, setSelectedGroupId, setEmailSender },
  );

  function send() {
    return handleSend({
      recording,
      tenantId,
      meetingName,
      meetingDate,
      version,
      summaryShort,
      includeLink,
      includeTranscript,
      sendWhatsApp,
      sendEmail,
      attachDocx,
      groupId: selectedGroupId,
      phone: directPhone,
      pick: waSender.pick,
      emailAddress,
      gmailFrom:
        emailSender === "gmail" && gmailToken?.google_email
          ? gmailToken.google_email
          : null,
      messageText,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>שתף סיכום פגישה</DialogTitle>
          <DialogDescription>
            {meetingName}
            {meetingDate ? ` · ${meetingDate}` : ""}
            {client?.name ? ` · ${client.name}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <SummaryVersionPicker
            version={version}
            onVersionChange={setPickedVersion}
            hasShort={!!summaryShort}
            includeLink={includeLink}
            onIncludeLinkChange={setIncludeLink}
            includeTranscript={includeTranscript}
            onIncludeTranscriptChange={setIncludeTranscript}
            tenantId={tenantId}
            recordingId={recording.id}
          />
          <ChannelChoice
            sendWhatsApp={sendWhatsApp}
            onSendWhatsAppChange={setSendWhatsApp}
            sendEmail={sendEmail}
            onSendEmailChange={setSendEmail}
          />

          {sendWhatsApp && (
            <WhatsAppTargetFields
              waSender={waSender}
              groups={groups}
              groupId={selectedGroupId}
              onGroupIdChange={setSelectedGroupId}
              phone={directPhone}
              onPhoneChange={setDirectPhone}
            />
          )}

          {sendEmail && (
            <EmailTargetFields
              address={emailAddress}
              onAddressChange={setEmailAddress}
              sender={emailSender}
              onSenderChange={setEmailSender}
              gmailEmail={gmailToken?.google_email}
            />
          )}

          <MessageAndSend
            hasDocx={!!recording.summary_file_url && version !== "link"}
            attachDocx={attachDocx}
            onAttachDocxChange={setAttachDocx}
            messageText={messageText}
            onMessageTextChange={setMessageText}
            onSend={send}
            isSending={isSending}
            canSend={!!recording.summary_md}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
