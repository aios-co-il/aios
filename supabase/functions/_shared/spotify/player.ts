/** Spotify's player for a signed-in user: their devices, play and pause. Needs Premium. */
import { TIMEOUT_MS } from "./token.ts";

type Json = Record<string, unknown>;

const API_URL = "https://api.spotify.com/v1";
const PLAYABLE =
  /^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?|spotify:)(episode|track|show|artist|album|playlist)[/:]([A-Za-z0-9]{22})/;

export type SpotifyDevice = {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
};

/** A Spotify link or URI as a URI, or null when it names nothing playable. */
export function toSpotifyUri(link: string): string | null {
  const match = PLAYABLE.exec(link.trim());
  return match ? `spotify:${match[1]}:${match[2]}` : null;
}

/** Spotify's JSON body, or {} for an empty or plain-text one. */
function readJson(text: string): Json {
  try {
    return text ? (JSON.parse(text) as Json) : {};
  } catch (error) {
    console.warn("[spotify] answer is not JSON", (error as Error).message);
    return {};
  }
}

/**
 * Calls the player API; Spotify's error message is thrown with its status. Play and pause can
 * succeed with a plain-text id instead of JSON, so only a read (GET) needs a JSON answer.
 */
async function call(
  method: string,
  path: string,
  token: string,
  fetcher: typeof fetch,
  body?: Json,
): Promise<Json> {
  const response = await fetcher(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await response.text();
  if (!response.ok) {
    const error = (readJson(text).error ?? {}) as Json;
    throw new Error(
      `Spotify ${response.status}: ${String(error.reason ?? error.message ?? "")}`,
    );
  }
  return method === "GET" ? (JSON.parse(text) as Json) : {};
}

export async function listDevices(token: string, fetcher: typeof fetch) {
  const body = await call("GET", "/me/player/devices", token, fetcher);
  const devices = Array.isArray(body.devices) ? body.devices : [];
  return devices
    .map((raw) => raw as Json)
    .filter((d) => typeof d.id === "string")
    .map((d) => ({
      id: String(d.id),
      name: String(d.name ?? ""),
      type: String(d.type ?? ""),
      is_active: d.is_active === true,
    }));
}

/** The public link of a URI; opening it on a phone opens the item in the Spotify app. */
export function toSpotifyLink(uri: string): string {
  const [, type, id] = uri.split(":");
  return `https://open.spotify.com/${type}/${id}`;
}

function isPhone(device: SpotifyDevice): boolean {
  return device.type.toLowerCase() === "smartphone";
}

/** The named device, else the active one, else the only one, else a phone; null when none fits. */
export function pickDevice(devices: Array<SpotifyDevice>, wanted: string) {
  const name = wanted.trim().toLowerCase();
  if (name) {
    return devices.find((d) => d.name.toLowerCase().includes(name)) ?? null;
  }
  return (
    devices.find((d) => d.is_active) ??
    (devices.length === 1 ? devices[0] : (devices.find(isPhone) ?? null))
  );
}

/** How often the device list is read again while an app that was just opened shows up in it. */
const DEVICE_WAIT_MS = 2000;
/** Waits when no device is open: a phone that starts Spotify from closed takes several seconds. */
const WAITS_FOR_ANY = 6;
/** Waits when only idle computers or speakers are open, in case the phone is just joining them. */
const WAITS_FOR_PHONE = 3;

/** The devices and the one to play on, read again until the phone that opens Spotify is there. */
export async function findDevice(
  token: string,
  wanted: string,
  fetcher: typeof fetch,
  waitMs = DEVICE_WAIT_MS,
) {
  for (let waits = 0; ; waits++) {
    const devices = await listDevices(token, fetcher);
    const target = pickDevice(devices, wanted);
    const settled =
      target && (wanted.trim() || target.is_active || isPhone(target));
    if (
      settled ||
      waits >= (devices.length === 0 ? WAITS_FOR_ANY : WAITS_FOR_PHONE)
    ) {
      return { devices, target };
    }
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
}

/** Starts the URI on the device: an episode or track alone, a show, artist, album or playlist as context. */
export async function play(
  token: string,
  uri: string,
  deviceId: string,
  fetcher: typeof fetch,
) {
  const single =
    uri.startsWith("spotify:episode:") || uri.startsWith("spotify:track:");
  await call(
    "PUT",
    `/me/player/play?device_id=${encodeURIComponent(deviceId)}`,
    token,
    fetcher,
    single ? { uris: [uri] } : { context_uri: uri },
  );
}

export async function pause(token: string, fetcher: typeof fetch) {
  await call("PUT", "/me/player/pause", token, fetcher);
}
