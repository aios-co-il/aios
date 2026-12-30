// The page the meeting bot opens as its camera (Recall Output Media). It hears the meeting through
// the browser's microphone input, answers through OpenAI Realtime, and speaks only when
// addressed by name (same rules as the turn-based bot). It has no tools: the server key it gets
// only carries the org's policy for unknown callers.
import { decideVoiceAction } from "./decide.js";
import { watchSpeaking } from "./glow.js";

const params = new URLSearchParams(location.search);
const sessionId = params.get("s");
const token = params.get("t");
const api = params.get("api");
const out = document.getElementById("out");
const nameEl = document.getElementById("name");
const statusEl = document.getElementById("status");
const dot = document.getElementById("dot");
const face = document.getElementById("face");

const KEY_LIFETIME_MS = 8.5 * 60 * 1000;
let pc = null;
let dc = null;
let mic = null;
let assistantName = "";
let muted = false;
let stopGlow = null;
let replyCount = 0;
let lastReplyAt = null;

async function call(action, extra = {}) {
  const res = await fetch(`${api}/meeting-live-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, session_id: sessionId, token, ...extra }),
  });
  if (!res.ok) {
    throw new Error(`${action} ${res.status}`);
  }
  return await res.json();
}

function render() {
  nameEl.textContent = assistantName;
  statusEl.textContent = muted ? "בשקט, אומרים לי לדבר ואדבר" : "מקשיבה";
  dot.className = muted ? "off" : "on";
  out.muted = muted;
  face.classList.toggle("muted", muted);
  if (mic) {
    mic.getAudioTracks().forEach((t) => (t.enabled = !muted));
  }
}

async function setMuted(value) {
  muted = value;
  render();
  if (muted && dc?.readyState === "open") {
    dc.send(JSON.stringify({ type: "response.cancel" }));
  }
  await call("set_muted", { muted: value }).catch(() => {});
}

function onEvent(event) {
  let data;
  try {
    data = JSON.parse(event.data);
  } catch {
    return;
  }
  if (data.type === "conversation.item.input_audio_transcription.completed") {
    const action = decideVoiceAction(data.transcript || "", {
      muted,
      assistantName,
      replyCount,
      maxReplies: 40,
      secondsSinceReply:
        lastReplyAt === null ? null : (Date.now() - lastReplyAt) / 1000,
    });
    if (action === "mute" || action === "unmute") {
      setMuted(action === "mute");
    } else if (action === "reply") {
      replyCount += 1;
      lastReplyAt = Date.now();
      dc.send(JSON.stringify({ type: "response.create" }));
    }
  }
}

async function connect() {
  const start = await call("start");
  assistantName = start.assistant_name;
  muted = start.muted;
  const next = new RTCPeerConnection();
  next.ontrack = (e) => {
    out.srcObject = e.streams[0];
    stopGlow?.();
    stopGlow = watchSpeaking(e.streams[0], (level) =>
      face.style.setProperty("--level", muted ? 0 : level),
    );
  };
  mic ??= await navigator.mediaDevices.getUserMedia({ audio: true });
  mic.getTracks().forEach((track) => next.addTrack(track, mic));
  const channel = next.createDataChannel("oai-events");
  channel.onmessage = onEvent;
  await next.setLocalDescription(await next.createOffer());
  const answer = await fetch(
    `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(start.model)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${start.client_secret}`,
        "Content-Type": "application/sdp",
      },
      body: next.localDescription.sdp,
    },
  );
  if (!answer.ok) {
    next.close();
    throw new Error(`handshake ${answer.status}`);
  }
  await next.setRemoteDescription({ type: "answer", sdp: await answer.text() });
  const old = pc;
  pc = next;
  dc = channel;
  old?.close();
  render();
}

async function main() {
  if (!sessionId || !token || !api) {
    statusEl.textContent = "קישור לא תקין";
    return;
  }
  call("picture")
    .then((r) => {
      if (r.picture_b64) {
        face.src = `data:image/jpeg;base64,${r.picture_b64}`;
        face.style.display = "block";
      }
    })
    .catch(() => {});
  try {
    await connect();
  } catch (e) {
    statusEl.textContent = "לא הצלחתי להתחבר";
    console.error(e);
    return;
  }
  // The key lives ten minutes: swap to a fresh connection before it ends.
  setInterval(() => connect().catch((e) => console.error(e)), KEY_LIFETIME_MS);
  // A mute pressed on screen (or by a person's command) reaches the page within seconds.
  setInterval(async () => {
    const state = await call("state").catch(() => null);
    if (state && state.muted !== muted) {
      muted = state.muted;
      render();
    }
  }, 3000);
}

main();
