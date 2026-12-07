// Kapso onboarding on Staging: an organization can create its Kapso
// customer, a setup link and its number's webhook. Sends through Kapso's
// proxy stay blocked (test numbers aside, staging-whatsapp-test.ts).

const ONBOARDING_PATH =
  /^\/platform\/v1\/(customers|customers\/[\w-]+\/setup_links|whatsapp\/phone_numbers\/\d+\/webhooks)$/i;

/** Whether a non-read request is one of Kapso's onboarding writes. */
export function kapsoOnboardingAllowed(verb: string, target: URL): boolean {
  return (
    verb === "POST" &&
    target.hostname === "api.kapso.ai" &&
    ONBOARDING_PATH.test(target.pathname)
  );
}
