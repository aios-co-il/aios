import type {
  DocumentKind,
  EditorState,
  SiteDocument,
} from "@functions/_shared/site-write/types.ts";

/** One document as the screen edits it: its stored row, if any, and its current content. */
export interface DocumentRef {
  kind: DocumentKind;
  slug: string;
}

/** The singleton documents' slug. */
export const DEFAULT_SLUG = "default";

/** The stored row of a document, or undefined before its first save. */
export function storedDocument(
  state: EditorState,
  ref: DocumentRef,
): SiteDocument | undefined {
  return state.documents.find(
    (doc) => doc.kind === ref.kind && doc.slug === ref.slug,
  );
}

/** The content the editor starts from: the stored draft, else the default. */
export function startingContent(state: EditorState, ref: DocumentRef): unknown {
  const stored = storedDocument(state, ref);
  if (stored) {
    return stored.draft;
  }

  const pages: Record<string, unknown> = state.defaults.pages;
  const posts: Record<string, unknown> = state.defaults.posts;
  switch (ref.kind) {
    case "page":
      return pages[ref.slug];
    case "post":
      return posts[ref.slug];
    case "theme":
      return state.defaults.theme;
    case "chrome":
      return state.defaults.chrome;
  }
}

/** The page slugs to offer: the defaults' and any stored ones. */
export function pageSlugs(state: EditorState): Array<string> {
  const stored = state.documents
    .filter((doc) => doc.kind === "page")
    .map((doc) => doc.slug);
  return [...new Set([...Object.keys(state.defaults.pages), ...stored])];
}

/** Whether the stored draft differs from what visitors see. */
export function hasUnpublishedChanges(doc: SiteDocument | undefined): boolean {
  return doc !== undefined && doc.published_version !== doc.version;
}
