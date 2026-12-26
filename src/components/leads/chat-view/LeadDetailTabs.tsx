import {
  DollarSign,
  FileText,
  FolderOpen,
  Paperclip,
  Phone,
  Users,
} from "lucide-react";
import ChatViewComponent from "@/components/chat/ChatView";
import { CallHistoryTab } from "@/components/telephony/CallHistoryTab";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { EditLeadDialog } from "@/components/forms/EditLeadDialog";
import { WhatsAppIcon } from "@/components/signatures/send/WhatsAppIcon";
import type { ChatViewLead } from "./types";

interface LeadDetailTabsProps {
  lead: ChatViewLead;
  activeTab: string;
  onTabChange: (tab: string) => void;
  isMobile: boolean;
}

const fieldTabs = [
  { value: "details", label: "פרטי ליד", Icon: FileText },
  { value: "proposals", label: "הצעות מחיר", Icon: DollarSign },
  { value: "docs", label: "מסמכים", Icon: FolderOpen },
  { value: "files", label: "קבצים", Icon: Paperclip },
  { value: "meeting", label: "קביעת פגישה", Icon: Users },
  { value: "calls", label: "שיחות", Icon: Phone },
];

/** The open lead's tabs: the lead form tabs, call history and WhatsApp chat. */
export function LeadDetailTabs({
  lead,
  activeTab,
  onTabChange,
  isMobile,
}: LeadDetailTabsProps) {
  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) =>
        onTabChange(value === "updates" ? "details" : value)
      }
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <TabsList
        // Phones: one row that scrolls sideways, starting from the right.
        dir={isMobile ? "rtl" : undefined}
        className={cn(
          "h-9 shrink-0 bg-muted/50",
          isMobile
            ? "mx-2 mt-2 justify-start overflow-x-auto [scrollbar-width:none] [&>*]:shrink-0"
            : "mx-4 mt-3 grid grid-cols-7 w-auto max-w-4xl mr-4 ml-auto",
        )}
      >
        {fieldTabs.map(({ value, label, Icon }) => (
          <TabsTrigger key={value} value={value} className="text-xs gap-1.5">
            <Icon className="h-3.5 w-3.5" />
            {label}
          </TabsTrigger>
        ))}
        <TabsTrigger value="whatsapp" className="text-xs gap-1.5">
          <WhatsAppIcon className="h-3.5 w-3.5" />
          WhatsApp
        </TabsTrigger>
      </TabsList>

      <div
        className={cn(
          "flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-background",
          isMobile ? "p-2" : "p-4",
          (activeTab === "whatsapp" || activeTab === "calls") && "hidden",
        )}
        dir="rtl"
      >
        {/* One form behind every field tab, kept mounted so unsaved edits survive a tab switch. */}
        <EditLeadDialog
          key={lead.id}
          lead={lead}
          open
          onOpenChange={() => {}}
          hideTrigger
          inline
          initialTab={activeTab}
        />
      </div>

      {activeTab === "calls" && (
        <div className="flex-1 min-h-0 p-4">
          <CallHistoryTab leadId={lead.id} />
        </div>
      )}

      {activeTab === "whatsapp" && (
        <div className="flex-1 min-h-0">
          {lead.phone ? (
            <ChatViewComponent
              contactId={lead.id}
              contactType="lead"
              senderPhone={lead.phone}
              contactName={lead.contact_name || lead.company_name || "ליד"}
            />
          ) : (
            <div className="text-center py-8 text-sm text-muted-foreground">
              אין מספר טלפון לליד זה
            </div>
          )}
        </div>
      )}
    </Tabs>
  );
}
