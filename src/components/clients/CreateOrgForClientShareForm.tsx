import { Loader2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CreateOrgResourceSections } from "@/components/clients/CreateOrgResourceSections";
import { CreateOrgShareSwitches } from "@/components/clients/CreateOrgShareSwitches";
import type {
  CreateOrgShareSelection,
  ShareableResource,
  ShareableResourceKind,
} from "@/lib/createOrgSharing";

type Props = {
  resourcesLoading: boolean;
  resources: Array<ShareableResource>;
  groupedResources: Map<ShareableResourceKind, Array<ShareableResource>>;
  selectedCount: number;
  ownerLabel: string;
  selection: CreateOrgShareSelection;
  onToggleResource: (resource: ShareableResource, checked: boolean) => void;
  onToggleSection: (kind: ShareableResourceKind, checked: boolean) => void;
  copyClientDetails: boolean;
  onCopyClientDetails: (value: boolean) => void;
  cloneCarmen: boolean;
  onCloneCarmen: (value: boolean) => void;
  shareLlm: boolean;
  onShareLlm: (value: boolean) => void;
};

export function CreateOrgForClientShareForm(props: Props) {
  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-muted/30 p-3 text-sm space-y-1">
        <p className="font-medium text-foreground">סיכום</p>
        <p className="text-muted-foreground">
          {props.resourcesLoading
            ? "טוען משאבים..."
            : `${props.selectedCount} פריטים נבחרו לשיתוף`}
        </p>
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Owner: </span>
          {props.ownerLabel}
        </p>
      </div>

      <ScrollArea className="h-[min(320px,45vh)] rounded-md border p-3">
        {props.resourcesLoading ? (
          <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin ml-2" />
            טוען חיבורים ומשאבים...
          </div>
        ) : props.resources.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            לא נמצאו משאבים לשיתוף — ניתן עדיין ליצור ארגון עם פרטי הלקוח בלבד.
          </p>
        ) : (
          <CreateOrgResourceSections
            groupedResources={props.groupedResources}
            selection={props.selection}
            onToggleResource={props.onToggleResource}
            onToggleSection={props.onToggleSection}
          />
        )}
      </ScrollArea>

      <CreateOrgShareSwitches
        copyClientDetails={props.copyClientDetails}
        onCopyClientDetails={props.onCopyClientDetails}
        cloneCarmen={props.cloneCarmen}
        onCloneCarmen={props.onCloneCarmen}
        shareLlm={props.shareLlm}
        onShareLlm={props.onShareLlm}
      />
    </div>
  );
}
