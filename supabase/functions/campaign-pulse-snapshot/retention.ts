/** The daily client retention run: paused, it sends nothing. */
export async function runDailyClientRetention() {
  // Paused until David defines the situations. Do not queue WhatsApp.
  return {
    mode: "retention_daily",
    enabled: false,
    sent: false,
    queued: false,
  };
}
