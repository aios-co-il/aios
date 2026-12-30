// The OpenAI Realtime model and turn settings of Carmen's live voice conversation.
export const REALTIME = {
  model: "gpt-realtime-2.1",
  // The model thinks before it speaks; more effort than this makes the caller wait longer.
  reasoning: { effort: "low" },
};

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
