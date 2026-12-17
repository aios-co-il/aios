import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type {
  CreateOrgShareSelection,
  ShareableResource,
  ShareableResourceKind,
} from "@/lib/createOrgSharing";
import {
  SECTION_LABELS,
  SECTION_ORDER,
  selectionKey,
} from "@/components/clients/createOrgDialogHelpers";

type Props = {
  groupedResources: Map<ShareableResourceKind, Array<ShareableResource>>;
  selection: CreateOrgShareSelection;
  onToggleResource: (resource: ShareableResource, checked: boolean) => void;
  onToggleSection: (kind: ShareableResourceKind, checked: boolean) => void;
};

export function CreateOrgResourceSections(props: Props) {
  const { selection } = props;

  return (
    <div className="space-y-4">
      {SECTION_ORDER.map((kind) => {
        const items = props.groupedResources.get(kind) || [];
        if (!items.length) {
          return null;
        }
        const key = selectionKey(kind);
        const selectedInSection = items.filter((item) =>
          selection[key].includes(item.id),
        ).length;
        const allSelected = selectedInSection === items.length;

        return (
          <section key={kind} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`section-${kind}`}
                  checked={allSelected}
                  onCheckedChange={(checked) =>
                    props.onToggleSection(kind, checked === true)
                  }
                />
                <Label htmlFor={`section-${kind}`} className="font-medium">
                  {SECTION_LABELS[kind]} ({selectedInSection}/{items.length})
                </Label>
              </div>
            </div>
            <div className="space-y-2 pr-6">
              {items.map((item) => (
                <label
                  key={item.id}
                  className={cn(
                    "flex items-start gap-2 rounded-md border p-2 cursor-pointer",
                    selection[key].includes(item.id)
                      ? "border-primary/40 bg-primary/5"
                      : "border-transparent",
                  )}
                >
                  <Checkbox
                    checked={selection[key].includes(item.id)}
                    onCheckedChange={(checked) =>
                      props.onToggleResource(item, checked === true)
                    }
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{item.label}</p>
                    {item.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">
                        {item.subtitle}
                      </p>
                    )}
                    {item.clientRelated && (
                      <p className="text-[11px] text-primary mt-0.5">
                        קשור ללקוח
                      </p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
