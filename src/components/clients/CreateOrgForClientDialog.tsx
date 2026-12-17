import { InlineDialog } from "@/components/ui/inline-dialog";
import { Button } from "@/components/ui/button";
import { Building2, Loader2 } from "lucide-react";
import { CreateOrgForClientResult } from "@/components/clients/CreateOrgForClientResult";
import { CreateOrgForClientShareForm } from "@/components/clients/CreateOrgForClientShareForm";
import { useCreateOrgForClientDialog } from "@/components/clients/useCreateOrgForClientDialog";

interface CreateOrgForClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client: { id: string; name: string; tenant_id?: string } | null;
  inline?: boolean;
  onCreated?: (tenantId: string) => void;
}

export function CreateOrgForClientDialog({
  open,
  onOpenChange,
  client,
  inline = false,
  onCreated,
}: CreateOrgForClientDialogProps) {
  const view = useCreateOrgForClientDialog({ open, client, onCreated });

  return (
    <InlineDialog
      open={open}
      onOpenChange={onOpenChange}
      inline={inline}
      title={
        <span className="flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          צור ארגון ללקוח
        </span>
      }
      description={`יוצר תת-ארגון עבור "${client?.name}" — בחר מה לשתף`}
      footer={
        view.result ? (
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            סגור
          </Button>
        ) : (
          <>
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={view.mutation.isPending}
            >
              ביטול
            </Button>
            <Button
              onClick={() => view.mutation.mutate()}
              disabled={view.mutation.isPending || view.resourcesLoading}
            >
              {view.mutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin ml-1" />
                  יוצר...
                </>
              ) : (
                "צור ארגון"
              )}
            </Button>
          </>
        )
      }
    >
      {view.result ? (
        <CreateOrgForClientResult result={view.result} />
      ) : (
        <CreateOrgForClientShareForm
          resourcesLoading={view.resourcesLoading}
          resources={view.resources}
          groupedResources={view.groupedResources}
          selectedCount={view.selectedCount}
          ownerLabel={view.ownerLabel}
          selection={view.selection}
          onToggleResource={view.toggleResource}
          onToggleSection={view.toggleSection}
          copyClientDetails={view.copyClientDetails}
          onCopyClientDetails={view.setCopyClientDetails}
          cloneCarmen={view.cloneCarmen}
          onCloneCarmen={view.setCloneCarmen}
          shareLlm={view.shareLlm}
          onShareLlm={view.setShareLlm}
        />
      )}
    </InlineDialog>
  );
}
