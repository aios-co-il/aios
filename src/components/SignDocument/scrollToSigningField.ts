/** Scrolls to a field once it renders (up to 24 retries, 50 ms apart) and focuses its input. */
export function scrollToSigningField(fieldId: string) {
  let attempts = 0;
  function tick() {
    const el = document.querySelector<HTMLElement>(
      `[data-sig-fill="${fieldId}"]`,
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const focusable = el.matches("input, textarea, button")
        ? el
        : el.querySelector<HTMLElement>("input, textarea");
      focusable?.focus({ preventScroll: true });
      return;
    }
    if (attempts++ < 24) {
      window.setTimeout(tick, 50);
    }
  }
  tick();
}
