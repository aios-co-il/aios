import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

const SharedDashboard = lazy(() => import("@/pages/SharedDashboardRoute"));
const SharedTable = lazy(() => import("@/pages/SharedTable"));
const SharedSeoMonthly = lazy(() => import("@/pages/SharedSeoMonthly"));
const SharedMeetingSummary = lazy(() => import("@/pages/SharedMeetingSummary"));
const PhoneRequest = lazy(() => import("@/pages/PhoneRequest"));
const OAuthConsent = lazy(() => import("@/pages/OAuthConsent/OAuthConsent"));
const OnboardingChat = lazy(() => import("@/pages/onboarding/OnboardingChat"));
const OnboardingStart = lazy(
  () => import("@/pages/onboarding/OnboardingStart"),
);

/**
 * Public share links: anyone holding the link opens the page without signing in. The OAuth
 * consent page is public too and sends a signed-out visitor to sign in itself. The onboarding
 * chat link lets a client's owner answer Lilo's questions. The phone page opens an action in the
 * phone app, which holds its own sign-in.
 */
export function sharedRoutes() {
  return (
    <>
      <Route
        path="/shared/dashboard/:shareToken"
        element={<SharedDashboard />}
      />
      <Route path="/shared/table/:shareToken" element={<SharedTable />} />
      <Route
        path="/shared/seo-monthly/:shareToken"
        element={<SharedSeoMonthly />}
      />
      <Route
        path="/shared/summary/:shareToken"
        element={<SharedMeetingSummary />}
      />
      <Route path="/phone/:id" element={<PhoneRequest />} />
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      <Route path="/onboarding" element={<OnboardingStart />} />
      <Route path="/onboarding/:token" element={<OnboardingChat />} />
    </>
  );
}
