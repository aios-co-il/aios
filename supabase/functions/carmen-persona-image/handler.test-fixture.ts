/** A recording stand-in for the clients carmen-persona-image uses. */

import type { DbClient } from "../_shared/supabase-clients.ts";
import type { PersonaImageDeps } from "./handler.ts";

export const TENANT = "11111111-1111-4111-8111-111111111111";
export const USER = "33333333-3333-4333-8333-333333333333";
export const PERSONA = "44444444-4444-4444-8444-444444444444";
export const PICTURE = `${TENANT}/agent-avatars/personas/drafts/a.png`;

export interface World {
  member: boolean;
  /** Whether the daily cap still has room. */
  capRoom: boolean;
  /** The character the caller can see (RLS), or null. */
  visiblePersona: { id: string; image_path: string | null } | null;
  /** Rows the skin write matches (0: the picture changed). */
  skinWriteRows: number;
  /** The skins the character holds now. */
  currentSkins: Record<string, string>;
  uploads: Array<string>;
  skinWrites: Array<Record<string, string>>;
  images: Array<string>;
  claims: Array<string>;
  background: Array<Promise<unknown>>;
}

export function world(patch: Partial<World> = {}): World {
  return {
    member: true,
    capRoom: true,
    visiblePersona: { id: PERSONA, image_path: PICTURE },
    skinWriteRows: 1,
    currentSkins: {},
    uploads: [],
    skinWrites: [],
    images: [],
    claims: [],
    background: [],
    ...patch,
  };
}

/** A query chain that answers with `result` whatever filters it gets. */
function chain(
  result: () => unknown,
  onUpdate?: (row: unknown) => void,
  single: () => unknown = result,
) {
  const query: Record<string, unknown> = {};
  for (const name of ["select", "eq", "limit"]) {
    query[name] = () => query;
  }
  query.update = (row: unknown) => {
    onUpdate?.(row);
    return query;
  };
  query.maybeSingle = () => Promise.resolve(single());
  query.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve(result()).then(resolve);
  return query;
}

function storage(w: World) {
  return {
    from: () => ({
      upload: (path: string) => {
        w.uploads.push(path);
        return Promise.resolve({ error: null });
      },
      download: () =>
        Promise.resolve({ data: new Blob([new Uint8Array([1])]), error: null }),
      createSignedUrl: (path: string) =>
        Promise.resolve({ data: { signedUrl: `signed:${path}` }, error: null }),
    }),
  };
}

export function deps(w: World): PersonaImageDeps {
  const db = {
    from: (table: string) =>
      table === "tenant_users"
        ? chain(() => ({
            data: w.member ? [{ user_id: USER }] : [],
            error: null,
          }))
        : chain(
            () => ({
              data: Array.from({ length: w.skinWriteRows }, () => ({
                id: PERSONA,
              })),
              error: null,
            }),
            (row) => {
              const skins = (row as { skin_paths: Record<string, string> })
                .skin_paths;
              w.skinWrites.push({ ...skins });
              w.currentSkins = { ...skins };
            },
            () => ({
              data: w.skinWriteRows ? { skin_paths: w.currentSkins } : null,
              error: null,
            }),
          ),
    rpc: (name: string, args: { p_kind?: string }) => {
      if (name === "is_super_admin") {
        return Promise.resolve({ data: false, error: null });
      }
      w.claims.push(String(args.p_kind));
      return Promise.resolve({ data: w.capRoom, error: null });
    },
    storage: storage(w),
  };
  const asCaller = {
    from: () => chain(() => ({ data: w.visiblePersona, error: null })),
    storage: storage(w),
  };
  return {
    db: db as unknown as DbClient,
    asCaller: asCaller as unknown as DbClient,
    userId: USER,
    imageMaker: () =>
      Promise.resolve((prompt) => {
        w.images.push(prompt);
        return Promise.resolve(new Uint8Array([137, 80, 78, 71]));
      }),
    background: (task) => w.background.push(task),
  };
}
