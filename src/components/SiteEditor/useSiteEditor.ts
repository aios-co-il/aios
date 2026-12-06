import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { DocumentKind } from "@functions/_shared/site-write/types.ts";
import { refusalMessage } from "./messages";
import {
  createPreviewLink,
  fetchEditorState,
  fetchHistory,
  fetchMedia,
  publishDocument,
  rollbackDocument,
  saveDraft,
  uploadMedia,
} from "./siteEditorApi";

/** Every site-editor query shares this prefix, so one invalidation refreshes the screen. */
export const SITE_EDITOR_KEY = ["site-editor"] as const;

/** The site's documents, defaults and schemas. */
export function useEditorState() {
  return useQuery({
    queryKey: [...SITE_EDITOR_KEY, "state"],
    queryFn: fetchEditorState,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Save, publish and rollback, each refreshing the screen and the preview when it lands. */
export function useSiteWrites(onWritten: () => void) {
  const queryClient = useQueryClient();
  const settle = {
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SITE_EDITOR_KEY });
      onWritten();
    },
    onError: (error: unknown) => toast.error(refusalMessage(error)),
  };

  return {
    save: useMutation({
      mutationFn: (input: {
        kind: DocumentKind;
        slug: string;
        content: unknown;
        expectedVersion: number;
      }) => saveDraft(input),
      ...settle,
    }),
    publish: useMutation({
      mutationFn: (input: { documentId: string; expectedVersion: number }) =>
        publishDocument(input.documentId, input.expectedVersion),
      ...settle,
      onSuccess: () => {
        settle.onSuccess();
        toast.success("פורסם. האתר יתעדכן תוך כדקה");
      },
    }),
    rollback: useMutation({
      mutationFn: rollbackDocument,
      ...settle,
      onSuccess: () => {
        settle.onSuccess();
        toast.success("הגרסה הוחזרה ופורסמה");
      },
    }),
  };
}

/** A document's revisions. */
export function useHistory(documentId: string | undefined) {
  return useQuery({
    queryKey: [...SITE_EDITOR_KEY, "history", documentId],
    queryFn: documentId ? () => fetchHistory(documentId) : skipToken,
  });
}

/** The site's uploaded files, and an upload that adds to them. */
export function useMedia() {
  const queryClient = useQueryClient();
  const media = useQuery({
    queryKey: [...SITE_EDITOR_KEY, "media"],
    queryFn: fetchMedia,
  });
  const upload = useMutation({
    mutationFn: (input: { file: File; alt: string }) =>
      uploadMedia(input.file, input.alt),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [...SITE_EDITOR_KEY, "media"],
      });
      toast.success("הקובץ הועלה");
    },
    onError: (error: unknown) => toast.error(refusalMessage(error)),
  });
  return { media, upload };
}

/** A preview token, renewed before its two hours run out. */
export function usePreviewToken() {
  return useQuery({
    queryKey: [...SITE_EDITOR_KEY, "preview"],
    queryFn: createPreviewLink,
    staleTime: 60 * 60 * 1000,
    refetchInterval: 90 * 60 * 1000,
  });
}
