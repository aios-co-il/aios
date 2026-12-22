import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ClientConnectionsTab } from "@/components/clients/ClientConnectionsTab";
import { ClientAutoSendTab } from "@/components/clients/ClientAutoSendTab/ClientAutoSendTab";
import { ClientUpdatesTab } from "@/components/clients/ClientUpdatesTab";
import { ClientLinkedFiles } from "@/components/clients/ClientLinkedFiles";
import { AttachmentsField } from "@/components/forms/AttachmentsField";
import { FolderLinksField } from "@/components/forms/FolderLinksField";
import { DetailsTab } from "./edit-client/DetailsTab";
import { EditClientHeader } from "./edit-client/EditClientHeader";
import { EditClientTabsList } from "./edit-client/EditClientTabsList";
import { MeetingTab } from "./edit-client/MeetingTab";
import type { EditClientDialogProps } from "./edit-client/types";
import { useEditClientDialog } from "./edit-client/useEditClientDialog";

/** Edits a client: details, connections, files, meeting, updates and auto-send. */
export function EditClientDialog(props: EditClientDialogProps) {
  const { client, open, onOpenChange, onDuplicate } = props;
  const s = useEditClientDialog(props);
  const { tenantId, files } = s;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-w-3xl h-[95vh] max-h-[95vh] overflow-y-auto flex flex-col"
      >
        <EditClientHeader
          clientId={client.id}
          clientName={client.name}
          onDuplicate={onDuplicate}
        />

        <Tabs defaultValue="details" className="w-full">
          <EditClientTabsList filesCount={files.filesCount} />

          <TabsContent value="details">
            <DetailsTab
              s={s}
              clientId={client.id}
              onOpenChange={onOpenChange}
            />
          </TabsContent>

          <TabsContent value="connections" className="mt-4">
            {tenantId && (
              <ClientConnectionsTab clientId={client.id} tenantId={tenantId} />
            )}
          </TabsContent>

          <TabsContent value="meeting" className="mt-4 space-y-4">
            <MeetingTab s={s} clientName={client.name} />
          </TabsContent>

          <TabsContent value="files" className="mt-4 space-y-6">
            <FolderLinksField
              links={files.folderLinks}
              onChange={files.setFolderLinks}
            />
            <AttachmentsField
              attachments={files.attachments}
              onChange={files.setAttachments}
              entityType="client"
              entityId={client.id}
            />
            {/* Files linked from team chat */}
            <div>
              <h4 className="text-sm font-medium mb-2">קבצים מצ׳אט הצוות</h4>
              <ClientLinkedFiles
                clientId={client.id}
                tenantId={tenantId || ""}
              />
            </div>
          </TabsContent>

          <TabsContent value="updates" className="mt-4">
            <ClientUpdatesTab
              clientId={client.id}
              clientName={client.name}
              currentMoodStatus={client.mood_status}
            />
          </TabsContent>

          <TabsContent value="auto-send" className="mt-4">
            <ClientAutoSendTab clientId={client.id} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
