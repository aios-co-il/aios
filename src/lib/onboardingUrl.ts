/** The full-screen onboarding chat URL for a link token. Add ?embed=1 to put it in an iframe. */
export function onboardingUrl(token: string): string {
  return `${window.location.origin}/onboarding/${token}`;
}
