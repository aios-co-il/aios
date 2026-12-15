import {
  ALL_CLIENTS_FILTER,
  type MarketingClientFilter,
} from "@/components/marketing/clientFilter";
import { CopyComposer } from "./copy/CopyComposer";
import { CopyEmptyState } from "./copy/CopyEmptyState";
import { CopyHandoffDialog } from "@/components/marketing/departments/CopyHandoffDialog";
import { CopyProjectHeader } from "./copy/CopyProjectHeader";
import { CopyThread } from "./copy/CopyThread";
import { CopyVariationEditDialog } from "./copy/CopyVariationEditDialog";
import { DeleteProjectDialog } from "./copy/DeleteProjectDialog";
import { NewProjectDialog } from "./copy/NewProjectDialog";
import { ProjectSettings } from "./copy/ProjectSettings";
import { ProjectSidebar } from "./copy/ProjectSidebar";
import { useCopyDepartment } from "./copy/useCopyDepartment";

interface Props {
  clientFilter: MarketingClientFilter;
  tenantId: string;
  onClientChange: (id: string | null) => void;
}

/** Copy studio: projects, Carmen's concepts and copy, and the handoff to creative. */
export function CopyDepartment({
  clientFilter,
  tenantId,
  onClientChange,
}: Props) {
  const copy = useCopyDepartment(tenantId, clientFilter);
  const { selected, view, handoff, editor } = copy;
  return (
    <div
      className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-muted/20"
      dir="rtl"
    >
      <ProjectSidebar
        items={copy.items}
        isLoading={copy.isLoading}
        clients={copy.clients}
        selectedId={copy.selectedId}
        projects={copy.projects}
        onSelect={copy.setSelectedId}
        onCreate={() => copy.setCreateOpen(true)}
      />
      <section className="flex min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <CopyProjectHeader
              selected={selected}
              view={view}
              handoff={handoff}
              onOpenSettings={() => copy.setSettingsOpen(true)}
            />
            <CopyThread
              selected={selected}
              tenantId={tenantId}
              view={view}
              chat={copy.chat}
              generation={copy.generation}
              edits={copy.edits}
              editor={editor}
              threadEndRef={copy.threadEndRef}
              refresh={copy.refresh}
            />
            <CopyComposer
              view={view}
              chat={copy.chat}
              onOpenSettings={() => copy.setSettingsOpen(true)}
            />
          </>
        ) : (
          <CopyEmptyState onCreate={() => copy.setCreateOpen(true)} />
        )}
      </section>
      <NewProjectDialog
        open={copy.createOpen}
        onClose={() => copy.setCreateOpen(false)}
        tenantId={tenantId}
        defaultClientId={
          clientFilter !== ALL_CLIENTS_FILTER ? clientFilter : null
        }
        onCreated={async (id) => {
          copy.setSelectedId(id);
          copy.setCreateOpen(false);
          await copy.refresh();
          copy.setSettingsOpen(true);
        }}
      />
      {selected && (
        <ProjectSettings
          open={copy.settingsOpen}
          onOpenChange={copy.setSettingsOpen}
          item={selected}
          tenantId={tenantId}
          clients={copy.clients}
          onClientChange={onClientChange}
          onSaved={copy.refresh}
        />
      )}
      <CopyHandoffDialog
        open={handoff.open}
        copyId={selected?.id ?? ""}
        copyTitle={selected?.title ?? null}
        projects={handoff.projects}
        selectedId={handoff.targetId}
        pending={handoff.pending}
        onSelectedIdChange={handoff.setTargetId}
        onClose={() => handoff.setOpen(false)}
        onConfirm={handoff.confirm}
      />
      <DeleteProjectDialog projects={copy.projects} />
      <CopyVariationEditDialog
        item={editor.item}
        draft={editor.draft}
        saving={editor.saving}
        onDraftChange={editor.setDraft}
        onClose={editor.close}
        onSave={() => void editor.save()}
      />
    </div>
  );
}
