import { useEffect, useState } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssetsPanel } from "../AssetsPanel/AssetsPanel";
import { StoryboardGrid, type StoryboardGridProps } from "../StoryboardGrid";
import { useEditPage } from "../useEditPage";
import { useWorkshopAssets } from "../useWorkshopAssets";
import {
  SCENES_FOLDER,
  folderTabs,
  pagesIn,
  projectFormat,
  type WorkshopArtifact,
} from "../workshopFeedModel";
import { EmptyBoard } from "./EmptyBoard";
import { type Editing, FeedPage } from "./FeedPage";
import { ASSETS_TAB, FolderTabs } from "./FolderTabs";
import { useFeedFollow } from "./useFeedFollow";

/**
 * The board: every page Carmen produced for the project, one under the other, newest at the
 * bottom. While you follow, a new page scrolls into view like a new message in the chat.
 */
export function WorkshopFeed({
  artifacts,
  loading,
  hasProject,
  selectedId,
  onSelect,
  tenantId,
  projectId,
  clientId,
  clientName,
  storyboard,
  openChat,
}: {
  artifacts: Array<WorkshopArtifact>;
  loading: boolean;
  hasProject: boolean;
  tenantId?: string;
  projectId?: string | null;
  /** The project's client, whose folder the narration recording is stored in. */
  clientId?: string | null;
  clientName?: string | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** The project's storyboard scenes; the scenes tab shows them as a grid of cards. */
  storyboard?: StoryboardGridProps;
  /** Opens Carmen's chat, where a concept approved on its page is sent. */
  openChat?: () => void;
}) {
  const [folder, setFolder] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const editPage = useEditPage(tenantId, projectId ?? null);
  const assets = useWorkshopAssets(tenantId, projectId ?? null);
  const inAssets = folder === ASSETS_TAB && !!projectId;
  const sceneCount = storyboard?.scenes.length ?? 0;
  const inGrid = folder === SCENES_FOLDER && sceneCount > 0;
  const pages = pagesIn(artifacts, inAssets ? null : folder);
  const folders = folderTabs(artifacts, sceneCount);
  const project = projectFormat(artifacts);
  const shown = pages.length;
  const latestStoryboard = [...pages]
    .reverse()
    .find((page) => page.kind === "storyboard")?.id;
  const itemId = artifacts[0]?.item_id;
  const { following, scroller, bottom, onScroll, jumpToLatest } = useFeedFollow(
    shown,
    itemId,
  );
  const recording =
    tenantId && projectId
      ? {
          tenantId,
          clientId: clientId ?? null,
          itemId: projectId,
          scenes: storyboard?.scenes ?? [],
          openChat,
        }
      : undefined;

  useEffect(() => {
    setFolder(null);
  }, [itemId]);

  /** Opens a folder; a scene stays picked only while its card is on screen. */
  function openFolder(next: string | null) {
    setFolder(next);
    if (next !== SCENES_FOLDER) {
      storyboard?.onSelect(null);
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-muted/30">
      {folders.length > 1 || (hasProject && !!projectId) ? (
        <FolderTabs
          folder={folder}
          folders={folders}
          total={artifacts.length}
          sceneCount={sceneCount}
          assetCount={assets.data?.length ?? 0}
          showAssets={!!projectId}
          onOpen={openFolder}
        />
      ) : null}
      <div
        ref={scroller}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-6 md:px-8"
      >
        {inAssets && tenantId && projectId ? (
          <AssetsPanel
            tenantId={tenantId}
            projectId={projectId}
            clientName={clientName}
            assets={assets.data ?? []}
            loading={assets.isLoading}
          />
        ) : inGrid && storyboard ? (
          <StoryboardGrid {...storyboard} />
        ) : shown === 0 ? (
          <EmptyBoard loading={loading} hasProject={hasProject} />
        ) : (
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
            {pages.map((artifact) => (
              <FeedPage
                key={artifact.id}
                artifact={artifact}
                selectedId={selectedId}
                onSelect={onSelect}
                editing={editing}
                onEditing={setEditing}
                editPage={editPage}
                format={project}
                recording={recording}
                showScenesLink={
                  artifact.id === latestStoryboard && sceneCount > 0
                }
                onOpenScenes={() => openFolder(SCENES_FOLDER)}
                openChat={openChat}
              />
            ))}
            <div ref={bottom} />
          </div>
        )}
      </div>
      {!following && pages.length > 0 && !inAssets && !inGrid ? (
        <Button
          type="button"
          size="sm"
          className="absolute bottom-4 start-4 h-8 gap-1.5 rounded-full shadow-lg"
          onClick={jumpToLatest}
        >
          <ArrowDown className="h-3.5 w-3.5" />
          לאחרון
        </Button>
      ) : null}
    </div>
  );
}
