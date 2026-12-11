import type { RefObject } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import {
  ASSET_BUCKET,
  assetTypeFor,
} from "../../../../supabase/functions/_shared/workshop/assets.ts";
import { workshopAssetsKey } from "../useWorkshopAssets";
import {
  MAX_UPLOAD_BYTES,
  assetStoragePath,
  type WorkshopAsset,
} from "../workshopAssets";

export type NewAsset = Omit<
  TablesInsert<"workshop_assets">,
  "tenant_id" | "item_id" | "source"
>;

/**
 * The project's asset writes, one at a time: add a row, upload files, mark a reference and
 * remove an asset. Each refreshes the asset list on success and toasts its failure.
 */
export function useAssetChanges(
  tenantId: string | undefined,
  projectId: string,
) {
  const queryClient = useQueryClient();

  /** Refetches the project's assets. */
  function refresh() {
    return queryClient.invalidateQueries({
      queryKey: workshopAssetsKey(tenantId, projectId),
    });
  }

  /** Inserts one of the user's own assets into the project. */
  async function insert(owner: string, row: NewAsset) {
    const { error } = await supabase.from("workshop_assets").insert({
      tenant_id: owner,
      item_id: projectId,
      source: "user",
      ...row,
    });
    if (error) {
      throw error;
    }
  }

  const change = useMutation({
    mutationFn: ({ task }: { task: () => Promise<void>; failure: string }) =>
      task(),
    onSuccess: refresh,
    onError: (_error, { failure }) => toast.error(failure),
  });

  /** Runs one write for the tenant, when there is one. */
  function run(task: (owner: string) => Promise<void>, failure: string) {
    if (tenantId) {
      change.mutate({ task: () => task(tenantId), failure });
    }
  }

  /** Uploads the files (each at most 10MB) and adds them as assets; then clears the input. */
  function upload(files: FileList | null, input: RefObject<HTMLInputElement>) {
    if (!files?.length) {
      return;
    }
    const list = Array.from(files);
    run(async (owner) => {
      for (const file of list) {
        if (file.size > MAX_UPLOAD_BYTES) {
          toast.error(`הקובץ ${file.name} גדול מ-10MB`);
          continue;
        }
        const path = assetStoragePath(owner, projectId, file.name, Date.now());
        const { error } = await supabase.storage
          .from(ASSET_BUCKET)
          .upload(path, file);
        if (error) {
          throw error;
        }
        // Stored as an identifier for the server tools; the hook signs it for display.
        const { data } = supabase.storage.from(ASSET_BUCKET).getPublicUrl(path);
        const type = assetTypeFor({ name: file.name, mime: file.type });
        await insert(owner, {
          asset_type: type === "link" ? "file" : type,
          title: file.name,
          url: data.publicUrl,
          storage_path: path,
          use_as_reference: false,
          meta: { mime: file.type, size: file.size },
        });
      }
      if (input.current) {
        input.current.value = "";
      }
    }, "ההעלאה נכשלה");
  }

  /** Marks the asset as a reference, or unmarks it. */
  function toggleReference(asset: WorkshopAsset) {
    return run(async () => {
      const { error } = await supabase
        .from("workshop_assets")
        .update({ use_as_reference: !asset.use_as_reference })
        .eq("id", asset.id);
      if (error) {
        throw error;
      }
    }, "לא הצלחנו לעדכן את הרפרנס");
  }

  /** Removes the asset, and its stored file unless it came with the client. */
  function remove(asset: WorkshopAsset) {
    return run(async () => {
      const { error } = await supabase
        .from("workshop_assets")
        .delete()
        .eq("id", asset.id);
      if (error) {
        throw error;
      }
      if (asset.storage_path && asset.source !== "client") {
        await supabase.storage.from(ASSET_BUCKET).remove([asset.storage_path]);
      }
    }, "לא הצלחנו להסיר את הנכס");
  }

  return {
    busy: change.isPending,
    run,
    insert,
    upload,
    toggleReference,
    remove,
  };
}
