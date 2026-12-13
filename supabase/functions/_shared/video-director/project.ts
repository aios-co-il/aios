/** The project row every director tool loads first, inside the caller's tenant. */
export type DirectorProject = {
  id: string;
  title: string | null;
  client_id: string | null;
  current_stage_id: string | null;
  payload?: { video?: { scene_engine?: string; sound_engine?: string } };
};

/** The rows of a query result, or none when it is not a list. */
export function rowsOf(data: unknown) {
  return Array.isArray(data) ? data : [];
}
