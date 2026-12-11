import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchGmailConnection } from "@/lib/gmailConnection";
import { openableRecordingUrl } from "@/lib/recordingFileUrl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { Send, Mail, MessageCircle, Loader2, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReportDeliveryChannel } from "@/lib/reportDelivery";
import { useRecordReportDelivery } from "@/hooks/useRecordReportDelivery";
import { markdownToWhatsApp } from "./summaryFormat";
import { buildSummaryEmailHtml } from "./summaryEmail";
import { GroupCombobox } from "./GroupCombobox";
import { ensureSummaryShareLink, useSummaryShort } from "./summaryShareLink";
import {
  SummaryVersionPicker,
  type SummaryVersion,
} from "./SummaryVersionPicker";
import { ReportSenderPicker } from "@/components/report-sender/ReportSenderPicker";
import { useReportSenderChoice } from "@/components/report-sender/useReportSenderChoice";
import { sendReportWhatsApp } from "@/components/report-sender/sendReportWhatsApp";

export interface ShareableRecording {
  id: string;
  meeting_topic: string | null;
  start_time: string | null;
  client_id: string | null;
  summary_md: string | null;
  summary_file_url: string | null;
}

interface ShareSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recording: ShareableRecording;
  tenantId: string;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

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
  const [isSending, setIsSending] = useState(false);
  const recordDelivery = useRecordReportDelivery();
  const { data: summaryShort } = useSummaryShort(recording.id, open);
  const [version, setVersion] = useState<SummaryVersion>("full");
  const [includeLink, setIncludeLink] = useState(true);
  useEffect(() => setVersion(summaryShort ? "short" : "full"), [summaryShort]);

  const meetingName = recording.meeting_topic || "פגישה";
  const meetingDate = recording.start_time
    ? new Date(recording.start_time).toLocaleDateString("he-IL")
    : "";

  const { data: client } = useQuery({
    queryKey: ["client-for-summary-share", recording.client_id],
    queryFn: async () => {
      if (!recording.client_id) {
        return null;
      }
      const { data } = await supabase
        .from("clients")
        .select("id, name, phone, email, whatsapp_group_id")
        .eq("id", recording.client_id)
        .single();
      return data;
    },
    enabled: !!recording.client_id && open,
  });

  const { data: groups } = useQuery({
    queryKey: ["whatsapp-groups-for-summary", tenantId],
    queryFn: async () => {
      const { data } = await supabase
        .from("whatsapp_groups")
        .select("id, group_name, group_chat_id")
        .eq("tenant_id", tenantId)
        .eq("is_blocked", false)
        .order("group_name");
      return data || [];
    },
    enabled: open,
  });

  const { data: gmailToken } = useQuery({
    queryKey: ["gmail-token-check"],
    queryFn: fetchGmailConnection,
    enabled: open,
  });

  useEffect(() => {
    if (client) {
      if (client.phone) {
        setDirectPhone(client.phone);
      }
      if (client.email) {
        setEmailAddress(client.email);
      }
      if (client.whatsapp_group_id) {
        setSelectedGroupId(client.whatsapp_group_id);
      }
    }
  }, [client]);

  useEffect(() => {
    if (gmailToken?.google_email) {
      setEmailSender("gmail");
    } else {
      setEmailSender("aios");
    }
  }, [gmailToken]);

  const handleSend = async () => {
    if (!recording.summary_md) {
      toast.error("אין סיכום לשליחה — צור סיכום קודם");
      return;
    }
    if (!sendWhatsApp && !sendEmail) {
      toast.error("יש לבחור לפחות אמצעי שליחה אחד");
      return;
    }

    setIsSending(true);
    const sentChannels: Array<ReportDeliveryChannel> = [];
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }

      const header = `*סיכום פגישה: ${meetingName}*${meetingDate ? `\n📅 ${meetingDate}` : ""}`;
      const chosen =
        version === "short" && summaryShort
          ? summaryShort
          : recording.summary_md;
      const link = includeLink
        ? await ensureSummaryShareLink(tenantId, recording.id)
        : null;
      const summaryText = link
        ? `${chosen}\n\n🔗 לסיכום המלא ולמשימות: ${link}`
        : chosen;

      if (sendWhatsApp) {
        const hasGroup = !!selectedGroupId;
        if (!hasGroup && !directPhone) {
          toast.error("יש לבחור קבוצה או להזין מספר טלפון");
          setIsSending(false);
          return;
        }

        const waText = [
          header,
          messageText.trim() ? `\n${messageText.trim()}` : "",
          "\n" + markdownToWhatsApp(summaryText),
        ]
          .join("\n")
          .trim();

        const recipient = {
          groupId: hasGroup ? selectedGroupId : null,
          phoneNumber: hasGroup ? null : directPhone,
          clientId: recording.client_id,
        };
        await sendReportWhatsApp({
          tenantId,
          pick: waSender.pick,
          text: waText,
          ...recipient,
          // Logged on the client card once, from report_deliveries.
          sendKind: "meeting_summary",
          sendRef: recording.id,
        });
        sentChannels.push("whatsapp");

        // Optional: the DOCX as an attached document
        if (attachDocx && recording.summary_file_url) {
          try {
            const docxBlob = await (
              await fetch(
                await openableRecordingUrl(recording.summary_file_url),
              )
            ).blob();
            await sendReportWhatsApp({
              tenantId,
              pick: waSender.pick,
              file: docxBlob,
              fileName: `סיכום פגישה - ${meetingName}.docx`,
              fileType: "document",
              ...recipient,
              sendKind: "meeting_summary",
              sendRef: recording.id,
            });
          } catch (docxErr) {
            console.error("DOCX attach failed:", docxErr);
          }
        }
        toast.success("הסיכום נשלח בוואטסאפ בהצלחה");
      }

      if (sendEmail) {
        if (!emailAddress) {
          toast.error("יש להזין כתובת אימייל");
          setIsSending(false);
          return;
        }

        const subject = `סיכום פגישה: ${meetingName}${meetingDate ? ` — ${meetingDate}` : ""}`;
        const html = buildSummaryEmailHtml({
          meetingName,
          meetingDate,
          messageText,
          summaryMd: summaryText,
        });

        let attachments: Array<{ filename: string; base64: string }> = [];
        if (attachDocx && recording.summary_file_url) {
          try {
            const docxBlob = await (
              await fetch(
                await openableRecordingUrl(recording.summary_file_url),
              )
            ).blob();
            attachments = [
              {
                filename: `סיכום פגישה - ${meetingName}.docx`,
                base64: await blobToBase64(docxBlob),
              },
            ];
          } catch (docxErr) {
            console.error("DOCX fetch for email failed:", docxErr);
          }
        }
        const docxMime =
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

        if (emailSender === "gmail" && gmailToken?.google_email) {
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/gmail-api`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                action: "send",
                to: emailAddress,
                subject,
                body: html,
                attachments: attachments.map((a) => ({
                  filename: a.filename,
                  mimeType: docxMime,
                  data: a.base64,
                })),
              }),
            },
          );
          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || "שגיאה בשליחה ב-Gmail");
          }
          toast.success(`הסיכום נשלח מ-${gmailToken.google_email}`);
        } else {
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-resend-email`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                to: emailAddress,
                subject,
                html,
                attachments: attachments.map((a) => ({
                  filename: a.filename,
                  content: a.base64,
                  contentType: docxMime,
                })),
              }),
            },
          );
          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error || "שגיאה בשליחת אימייל");
          }
          toast.success("הסיכום נשלח באימייל בהצלחה");
        }
        sentChannels.push("email");
      }

      onOpenChange(false);
    } catch (error) {
      console.error("Error sending summary:", error);
      toast.error(
        "שגיאה בשליחת הסיכום: " + (error instanceof Error ? error.message : ""),
      );
    } finally {
      recordDelivery.mutate({
        tenantId,
        clientId: recording.client_id,
        targetType: "meeting_summary",
        targetId: recording.id,
        title: meetingName,
        requested: { whatsapp: sendWhatsApp, email: sendEmail },
        sent: sentChannels,
        extraDetails: {
          meeting_date: meetingDate || null,
          recording_id: recording.id,
          summary_version: version,
          share_link: includeLink,
        },
      });
      setIsSending(false);
    }
  };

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
            onVersionChange={setVersion}
            hasShort={!!summaryShort}
            includeLink={includeLink}
            onIncludeLinkChange={setIncludeLink}
            tenantId={tenantId}
            recordingId={recording.id}
          />
          <div className="space-y-3">
            <Label className="text-sm font-medium">אמצעי שליחה</Label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={sendWhatsApp}
                  onCheckedChange={(checked) => setSendWhatsApp(!!checked)}
                />
                <MessageCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm">וואטסאפ</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={sendEmail}
                  onCheckedChange={(checked) => setSendEmail(!!checked)}
                />
                <Mail className="h-4 w-4 text-blue-600" />
                <span className="text-sm">אימייל</span>
              </label>
            </div>
          </div>

          {sendWhatsApp && (
            <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
              <ReportSenderPicker
                choice={waSender}
                groups={groups}
                groupId={selectedGroupId}
              />
              <div>
                <Label className="text-sm">קבוצת וואטסאפ (חיפוש לפי שם)</Label>
                <GroupCombobox
                  groups={groups || []}
                  value={selectedGroupId}
                  onChange={setSelectedGroupId}
                />
              </div>
              <div>
                <Label htmlFor="summary-direct-phone" className="text-sm">
                  או מספר טלפון ישיר
                </Label>
                <Input
                  id="summary-direct-phone"
                  value={directPhone}
                  onChange={(e) => setDirectPhone(e.target.value)}
                  placeholder="05xxxxxxxx"
                  dir="ltr"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  אם נבחרה קבוצה — היא תקבל עדיפות. אחרת תישלח הודעה למספר.
                </p>
              </div>
            </div>
          )}

          {sendEmail && (
            <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
              <div>
                <Label htmlFor="summary-email" className="text-sm">
                  כתובת אימייל של הנמען
                </Label>
                <Input
                  id="summary-email"
                  type="email"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="example@email.com"
                  dir="ltr"
                />
              </div>
              <div>
                <Label className="text-sm mb-2 block">שלח מ-</Label>
                <RadioGroup
                  value={emailSender}
                  onValueChange={(v) => setEmailSender(v as "aios" | "gmail")}
                  className="space-y-1"
                >
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <RadioGroupItem value="aios" id="summary-sender-aios" />
                    <span>
                      AIOS{" "}
                      <span className="text-muted-foreground text-xs">
                        (noreply@aios.co.il)
                      </span>
                    </span>
                  </label>
                  <label
                    className={cn(
                      "flex items-center gap-2 text-sm",
                      gmailToken?.google_email
                        ? "cursor-pointer"
                        : "cursor-not-allowed opacity-50",
                    )}
                  >
                    <RadioGroupItem
                      value="gmail"
                      id="summary-sender-gmail"
                      disabled={!gmailToken?.google_email}
                    />
                    <span>
                      Gmail שלי{" "}
                      {gmailToken?.google_email ? (
                        <span className="text-muted-foreground text-xs">
                          ({gmailToken.google_email})
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">
                          (לא מחובר)
                        </span>
                      )}
                    </span>
                  </label>
                </RadioGroup>
              </div>
            </div>
          )}

          {recording.summary_file_url && (
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <Checkbox
                checked={attachDocx}
                onCheckedChange={(checked) => setAttachDocx(!!checked)}
              />
              <Paperclip className="h-4 w-4 text-muted-foreground" />
              <span>צרף גם את קובץ ה-Word של הסיכום</span>
            </label>
          )}

          <div>
            <Label htmlFor="summary-message-text" className="text-sm">
              טקסט מלווה (אופציונלי)
            </Label>
            <Textarea
              id="summary-message-text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="הודעה אישית שתופיע לפני הסיכום..."
              rows={2}
            />
          </div>

          <Button
            onClick={handleSend}
            disabled={isSending || !recording.summary_md}
            className="w-full"
          >
            {isSending ? (
              <>
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                שולח...
              </>
            ) : (
              <>
                <Send className="ml-2 h-4 w-4" />
                שלח סיכום
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
