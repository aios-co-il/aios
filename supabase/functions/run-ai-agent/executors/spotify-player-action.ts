import {
  findDevice,
  listDevices,
  pause,
  play,
  type SpotifyDevice,
  toSpotifyLink,
} from "../../_shared/spotify/player.ts";

/** The devices as the model reads them: one with nothing playing on it can still be played on. */
function described(devices: Array<SpotifyDevice>) {
  return {
    devices: devices.map(({ name, type, is_active }) => ({
      name,
      type,
      playing_now: is_active,
    })),
    note: "אפשר לנגן בכל מכשיר שברשימה, גם כש-playing_now הוא false.",
  };
}

/** Runs one spotify_player action with the user's own access token. */
export async function runPlayerAction(
  action: string,
  token: string,
  uri: string | null,
  device: string,
  {
    fetch: fetcher,
    deviceWaitMs,
  }: {
    fetch: typeof fetch;
    deviceWaitMs?: number;
  },
) {
  if (action === "pause") {
    await pause(token, fetcher);
    return { paused: true };
  }
  if (action === "devices" || !uri) {
    return described(await listDevices(token, fetcher));
  }
  const { devices, target } = await findDevice(
    token,
    device,
    fetcher,
    deviceWaitMs,
  );
  if (!target) {
    return {
      error:
        "לא נוגן: לא מצאתי מכשיר מתאים. אם הרשימה ריקה, ספוטיפיי סגור. תני למשתמש את open_link: לחיצה עליו פותחת את זה בספוטיפיי שבטלפון. אם יש מכשירים, אפשר לבחור device מהרשימה.",
      open_link: toSpotifyLink(uri),
      ...described(devices),
    };
  }
  await play(token, uri, target.id, fetcher);
  return { playing: uri, device: target.name };
}
