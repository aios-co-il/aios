import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useTenantPath } from "@/hooks/useTenantPath";
import { GmailBulkBar } from "@/components/gmail/GmailBulkBar";
import { GmailComposeDialog } from "@/components/gmail/GmailComposeDialog";
import { GmailMessageList } from "@/components/gmail/GmailMessageList";
import { GmailMessageView } from "@/components/gmail/GmailMessageView";
import { GmailNotConnected } from "@/components/gmail/GmailNotConnected";
import { GmailPagination } from "@/components/gmail/GmailPagination";
import { GmailToolbar } from "@/components/gmail/GmailToolbar";
import { GmailTopBar } from "@/components/gmail/GmailTopBar";
import { ProcessInvoicesDialog } from "@/components/gmail/ProcessInvoicesDialog";
import { extractEmail } from "@/components/gmail/gmailFormat";
import type { EmailMessage } from "@/components/gmail/gmailTypes";
import { useCompose } from "@/components/gmail/useCompose";
import { useGmailSettings } from "@/components/gmail/useGmailSettings";
import { useInbox } from "@/components/gmail/useInbox";
import { useMessageActions } from "@/components/gmail/useMessageActions";
import { useSenderAndCategoryActions } from "@/components/gmail/useSenderAndCategoryActions";

/** The user's Gmail inbox: filter, read, reply, file, block, delete and process invoices. */
export default function Gmail() {
  const { tenantId } = useCurrentTenant();
  const { userId } = useCurrentUser();
  const navigate = useNavigate();
  const { buildPath } = useTenantPath();
  const [selectedMessage, setSelectedMessage] = useState<EmailMessage | null>(
    null,
  );
  const [processInvoicesOpen, setProcessInvoicesOpen] = useState(false);
  const settings = useGmailSettings(tenantId, userId);
  const inbox = useInbox(settings);
  const { selection, messages, categoryMap } = inbox;
  const compose = useCompose(selectedMessage, inbox.refetch);
  const messageActions = useMessageActions({
    onOpened: setSelectedMessage,
    refetch: inbox.refetch,
    clearSelection: selection.clear,
  });
  const senderActions = useSenderAndCategoryActions(
    { tenantId, userId },
    inbox.page?.messages,
    selection.clear,
  );
  const { categories } = settings;

  /** Opens the Gmail settings page. */
  function openSettings() {
    navigate(buildPath("gmail-settings"));
  }

  /** Blocks the message's sender and every sender of the same subject. */
  function blockSenderOf(msg: EmailMessage) {
    senderActions.blockSender({
      email: extractEmail(msg.from),
      subject: msg.subject,
    });
  }

  if (!settings.connectionStatus?.connected) {
    return <GmailNotConnected onOpenSettings={openSettings} />;
  }

  return (
    <div className="container mx-auto p-4 space-y-3" dir="rtl">
      <GmailTopBar
        googleEmail={settings.connectionStatus?.google_email}
        onOpenSettings={openSettings}
        onCompose={compose.composeNew}
      />
      <GmailToolbar inbox={inbox} categories={categories} />

      {selection.selectedIds.size > 0 && (
        <GmailBulkBar
          count={selection.selectedIds.size}
          categories={categories}
          onAssignCategory={(categoryId) =>
            senderActions.bulkAssignCategory({
              ids: [...selection.selectedIds],
              categoryId,
            })
          }
          onBlock={() =>
            senderActions.bulkBlock(
              messages
                .filter((m) => selection.selectedIds.has(m.id))
                .map((m) => extractEmail(m.from)),
            )
          }
          onProcessInvoices={() => setProcessInvoicesOpen(true)}
          onDelete={() => messageActions.bulkTrash([...selection.selectedIds])}
          deleting={messageActions.bulkTrashPending}
        />
      )}

      {selectedMessage ? (
        <GmailMessageView
          message={selectedMessage}
          onBack={() => setSelectedMessage(null)}
          onReply={() => compose.reply(selectedMessage)}
          onTrash={() => {
            messageActions.trash(selectedMessage.id);
            setSelectedMessage(null);
          }}
          onBlock={() => blockSenderOf(selectedMessage)}
        />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <GmailMessageList
              isLoading={inbox.isLoading}
              messages={messages}
              categories={categories}
              categoryMap={categoryMap}
              selectedIds={selection.selectedIds}
              onToggleAll={() => selection.toggleAll(messages.map((m) => m.id))}
              rowActions={(msg) => ({
                onToggle: () => selection.toggle(msg.id),
                onOpen: () => messageActions.openMessage(msg.id),
                onAssignCategory: (categoryId) =>
                  senderActions.assignCategory({
                    messageId: msg.id,
                    categoryId,
                  }),
                onTrash: () => messageActions.trash(msg.id),
                onBlock: () => blockSenderOf(msg),
              })}
            />
            <GmailPagination
              currentPage={inbox.paging.currentPage}
              totalPages={inbox.totalPages}
              totalEstimate={inbox.totalEstimate}
              hasNext={!!inbox.page?.nextPageToken}
              onPrev={inbox.paging.goToPrevPage}
              onNext={() =>
                inbox.paging.goToNextPage(inbox.page?.nextPageToken)
              }
            />
          </CardContent>
        </Card>
      )}

      <GmailComposeDialog compose={compose} />
      <ProcessInvoicesDialog
        key={tenantId}
        open={processInvoicesOpen}
        onOpenChange={setProcessInvoicesOpen}
        messageIds={
          selection.selectedIds.size > 0
            ? [...selection.selectedIds]
            : messages.map((m) => m.id)
        }
      />
    </div>
  );
}
