// The OpenAI Realtime model and turn settings of Carmen's live voice conversation.
export const REALTIME_MODEL = "gpt-realtime";

// When Carmen answers: after 350 ms of silence (the default waits longer and felt slow,
// David 5 Nov), keeping speech that started 300 ms earlier; she can still be interrupted.
export const TURN_DETECTION = {
  type: "server_vad",
  threshold: 0.5,
  prefix_padding_ms: 300,
  silence_duration_ms: 350,
  create_response: true,
  interrupt_response: true,
};
