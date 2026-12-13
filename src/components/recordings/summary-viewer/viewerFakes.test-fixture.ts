/** Fakes for the summary viewer: supabase update, regenerate hook and file opener. */
import { out, world } from "./viewerWorld.test-fixture";

/** A supabase client whose zoom_recordings update logs its filters and answers (or waits) per the world. */
export const fakeSupabase = {
  from: (table: string) => ({
    update: (values: unknown) => ({
      in: (column: string, ids: Array<string>) => {
        out.log.push(
          `db ${table} update ${JSON.stringify(values)} in ${column} ${ids.join(",")}`,
        );
        const answer = {
          error:
            world.updateError === null ? null : { message: world.updateError },
        };
        if (!world.holdUpdate) {
          return Promise.resolve(answer);
        }
        return new Promise((resolve) => out.held.push(() => resolve(answer)));
      },
    }),
  }),
};

/** Stands in for useRegenerateRecordingSummary. */
export function useRegenerateFake(args: {
  tenantId: string;
  recordingIds: Array<string>;
  onRegenerated: (summary: string) => void;
}) {
  world.regenerated = args.onRegenerated;
  return {
    isPending: world.regenPending,
    mutate: () =>
      out.log.push(
        `regenerate ${args.tenantId} ${args.recordingIds.join(",")}`,
      ),
  };
}

/** Stands in for openRecordingFile. */
export function openRecordingFileFake(url: string): Promise<void> {
  out.log.push(`open ${url}`);
  return world.openFails
    ? Promise.reject(new Error("sign failed"))
    : Promise.resolve();
}
