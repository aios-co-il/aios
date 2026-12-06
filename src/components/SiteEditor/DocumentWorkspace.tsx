import { useState } from "react";
import type { EditorState } from "@functions/_shared/site-write/types.ts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type DocumentRef,
  startingContent,
  storedDocument,
} from "./documentDrafts";
import { FieldEditor } from "./FieldEditor";
import { HistoryTab } from "./HistoryTab";
import { MediaTab } from "./MediaTab";
import { PageEditor } from "./PageEditor";
import { PublishBar } from "./PublishBar";
import { useSiteWrites } from "./useSiteEditor";

/**
 * The open document: its fields, save and publish, and its history. The screen remounts it for
 * each document and each stored version, so the edited content always starts from what is stored.
 */
export function DocumentWorkspace(props: {
  state: EditorState;
  docRef: DocumentRef;
  onWritten: () => void;
}) {
  const { state, docRef } = props;
  const stored = storedDocument(state, docRef);
  const [content, setContent] = useState(() => startingContent(state, docRef));
  const dirty = content !== startingContent(state, docRef);
  const writes = useSiteWrites(props.onWritten);

  return (
    <div className="flex flex-col gap-4">
      <PublishBar
        stored={stored}
        dirty={dirty}
        saving={writes.save.isPending}
        publishing={writes.publish.isPending}
        onSave={() =>
          writes.save.mutate({
            ...docRef,
            content,
            expectedVersion: stored?.version ?? 0,
          })
        }
        onPublish={() =>
          stored &&
          writes.publish.mutate({
            documentId: stored.id,
            expectedVersion: stored.version,
          })
        }
      />

      <Tabs defaultValue="content">
        <TabsList>
          <TabsTrigger value="content">תוכן</TabsTrigger>
          <TabsTrigger value="media">מדיה</TabsTrigger>
          <TabsTrigger value="history">היסטוריה</TabsTrigger>
        </TabsList>
        <TabsContent value="content" className="pt-3">
          {docRef.kind === "page" ? (
            <PageEditor
              pageField={state.schema.page}
              sectionField={state.schema.section}
              content={content}
              onChange={setContent}
            />
          ) : (
            <FieldEditor
              field={state.schema[docRef.kind]}
              value={content}
              onChange={setContent}
            />
          )}
        </TabsContent>
        <TabsContent value="media" className="pt-3">
          <MediaTab />
        </TabsContent>
        <TabsContent value="history" className="pt-3">
          <HistoryTab
            stored={stored}
            rollingBack={writes.rollback.isPending}
            onRollback={(toVersion) =>
              stored &&
              writes.rollback.mutate({
                documentId: stored.id,
                toVersion,
                expectedVersion: stored.version,
              })
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
