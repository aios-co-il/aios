/** Signed links for task files: opening one, image thumbnails, and removing a file. */
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { TaskAttachment } from "./attachmentFiles";

/** Signs each file once per mount and reuses the link. */
export function useAttachmentLinks(
  attachments: Array<TaskAttachment>,
  onAttachmentsChange: (a: Array<TaskAttachment>) => void,
) {
  const [signed, setSigned] = useState<Record<string, string>>({});

  async function remove(i: number) {
    const a = attachments[i];
    if (a.path) {
      await supabase.storage.from("task-attachments").remove([a.path]);
    }
    onAttachmentsChange(attachments.filter((_, idx) => idx !== i));
  }

  async function open(a: TaskAttachment) {
    if (signed[a.path]) {
      window.open(signed[a.path], "_blank");
      return;
    }
    const { data } = await supabase.storage
      .from("task-attachments")
      .createSignedUrl(a.path, 3600);
    if (data?.signedUrl) {
      setSigned((s) => ({ ...s, [a.path]: data.signedUrl }));
      window.open(data.signedUrl, "_blank");
    }
  }

  async function getThumb(a: TaskAttachment) {
    if (signed[a.path]) {
      return;
    }
    const { data } = await supabase.storage
      .from("task-attachments")
      .createSignedUrl(a.path, 3600);
    if (data?.signedUrl) {
      setSigned((s) => ({ ...s, [a.path]: data.signedUrl }));
    }
  }

  // Each render asks for a link for every image still without one (as before
  // the split, whatever the layout shows).
  for (const a of attachments) {
    if (a.type?.startsWith("image/") && !signed[a.path]) {
      void getThumb(a);
    }
  }

  return { signed, open, remove };
}
