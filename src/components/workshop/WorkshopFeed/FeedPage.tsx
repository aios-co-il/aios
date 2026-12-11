import { LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { prefillComposer } from "@/lib/workshopBridge";
import { PageActions } from "../PageActions";
import { PageBody } from "../PageBody";
import { PageEditForm } from "../PageEditForm";
import { approveConceptLine, draftOf, type PageDraft } from "../pageEdit";
import { type useEditPage } from "../useEditPage";
import {
  pageTypeFor,
  type projectFormat,
  type WorkshopArtifact,
} from "../workshopFeedModel";

export type Editing = { id: string; draft: PageDraft } | null;

/**
 * One page of the board: its body (or its edit form), and a footer with its title, its actions
 * and, on the latest storyboard, a way to the scenes grid. A click selects it or lets it go.
 */
export function FeedPage({
  artifact,
  selectedId,
  onSelect,
  editing,
  onEditing,
  editPage,
  format,
  recording,
  showScenesLink,
  onOpenScenes,
  openChat,
}: {
  artifact: WorkshopArtifact;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  editing: Editing;
  onEditing: (next: Editing) => void;
  editPage: ReturnType<typeof useEditPage>;
  format: ReturnType<typeof projectFormat>;
  recording: Parameters<typeof PageActions>[0]["recording"];
  showScenesLink: boolean;
  onOpenScenes: () => void;
  openChat?: () => void;
}) {
  return (
    <article
      aria-label={artifact.title}
      onClick={() => onSelect(selectedId === artifact.id ? null : artifact.id)}
      className={cn(
        "cursor-pointer overflow-hidden rounded-2xl border bg-card shadow-sm transition",
        selectedId === artifact.id
          ? "border-pink-400 ring-2 ring-pink-400/40"
          : "hover:shadow-md",
      )}
    >
      {editing?.id === artifact.id ? (
        <PageEditForm
          initial={editing.draft}
          saving={editPage.isPending}
          onCancel={() => onEditing(null)}
          onSave={(draft) =>
            editPage.mutate(
              { artifact, draft },
              { onSuccess: () => onEditing(null) },
            )
          }
        />
      ) : (
        <PageBody artifact={artifact} format={format} />
      )}
      {artifact.title && pageTypeFor(artifact) !== "brief" ? (
        <footer className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">{artifact.title}</span>
          <PageActions
            artifact={artifact}
            onEdit={() => {
              const draft = draftOf(artifact);
              if (draft) {
                onEditing({ id: artifact.id, draft });
              }
            }}
            onApproveConcept={() => {
              openChat?.();
              prefillComposer(`${approveConceptLine(artifact)}\n`);
            }}
            recording={recording}
          />
          {showScenesLink ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 shrink-0 gap-1 rounded-full px-3 text-xs"
              onClick={(event) => {
                event.stopPropagation();
                onOpenScenes();
              }}
            >
              <LayoutGrid className="h-3 w-3" />
              ללוח הסצנות
            </Button>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
