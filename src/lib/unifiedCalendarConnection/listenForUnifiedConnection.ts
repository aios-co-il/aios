export function listenForUnifiedConnection(onConnected: () => void) {
  function handler(event: MessageEvent) {
    if (
      event.origin !== window.location.origin ||
      event.data?.type !== "unified-connected"
    ) {
      return;
    }

    window.removeEventListener("message", handler);
    onConnected();
  }

  window.addEventListener("message", handler);

  return () => window.removeEventListener("message", handler);
}
