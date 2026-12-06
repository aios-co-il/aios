import { useState } from "react";
import {
  DEFAULT_SLUG,
  type DocumentRef,
  pageSlugs,
  storedDocument,
} from "./documentDrafts";
import { DocumentWorkspace } from "./DocumentWorkspace";
import { refusalMessage } from "./messages";
import { PreviewPane } from "./PreviewPane";
import { useEditorState } from "./useSiteEditor";

const PAGE_NAMES: Record<string, string> = {
  home: "דף הבית",
  testimonials: "המלצות",
  "white-label": "White Label",
  academy: "אקדמיה",
};

/** The site editing screen: pick a document, edit it on the right, see the drafts on the left. */
export function SiteEditorScreen() {
  const state = useEditorState();
  const [docRef, setDocRef] = useState<DocumentRef>({
    kind: "page",
    slug: "home",
  });
  const [reloadKey, setReloadKey] = useState(0);

  if (state.isPending) {
    return <p className="p-6 text-muted-foreground">טוען…</p>;
  }
  if (state.isError) {
    return (
      <p className="p-6 text-destructive">{refusalMessage(state.error)}</p>
    );
  }

  const stored = storedDocument(state.data, docRef);
  const previewPath =
    docRef.kind === "page" && docRef.slug !== "home" ? `/${docRef.slug}` : "/";
  const options: Array<{ value: string; label: string }> = [
    ...pageSlugs(state.data).map((slug) => ({
      value: `page/${slug}`,
      label: PAGE_NAMES[slug] ?? slug,
    })),
    { value: `theme/${DEFAULT_SLUG}`, label: "עיצוב: צבעים, גופנים וגדלים" },
    { value: `chrome/${DEFAULT_SLUG}`, label: "תפריט ותחתית" },
  ];

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-4 p-4" dir="rtl">
      <aside className="flex w-[440px] shrink-0 flex-col gap-3 overflow-y-auto">
        <h1 className="text-xl font-bold">עריכת האתר</h1>
        <select
          className="h-10 rounded-md border bg-background px-3"
          value={`${docRef.kind}/${docRef.slug}`}
          onChange={(event) => {
            const [kind, slug] = event.target.value.split("/") as [
              DocumentRef["kind"],
              string,
            ];
            setDocRef({ kind, slug });
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <DocumentWorkspace
          key={`${docRef.kind}/${docRef.slug}/${stored?.version ?? 0}`}
          state={state.data}
          docRef={docRef}
          onWritten={() => setReloadKey((key) => key + 1)}
        />
      </aside>
      <main className="flex-1">
        <PreviewPane path={previewPath} reloadKey={reloadKey} />
      </main>
    </div>
  );
}
