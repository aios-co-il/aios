import {
  pictureBucketOf,
  readPictureRequest,
} from "../attachments/picture-request.ts";
import { pictureCallerOf } from "./picture-caller.ts";
import type { RunState } from "./state.ts";
import {
  type ProjectFile,
  projectFileStore,
  shareStoredFiles,
} from "../../_shared/project-routes/files.ts";

/**
 * The pictures attached to this turn, shared with the project. Only the paths
 * readPictureRequest accepts (the caller's own folder, or the WhatsApp turn's org folder)
 * are read.
 */
export async function turnFiles(run: RunState): Promise<Array<ProjectFile>> {
  const caller = pictureCallerOf(run);
  const { pictures } = readPictureRequest(
    run.input.bodyJson?.attachments,
    caller,
  );
  if (pictures.length === 0) {
    return [];
  }
  const bucket = pictureBucketOf(caller);
  return await shareStoredFiles(
    projectFileStore(run.supabase),
    run.resolvedTenantId,
    pictures.map((picture) => ({
      bucket,
      path: picture.path,
      name: picture.name,
    })),
  );
}
