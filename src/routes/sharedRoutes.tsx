import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

const SharedDashboard = lazy(() => import("@/pages/SharedDashboardRoute"));
const SharedTable = lazy(() => import("@/pages/SharedTable"));
const SharedSeoMonthly = lazy(() => import("@/pages/SharedSeoMonthly"));
const SharedMeetingSummary = lazy(() => import("@/pages/SharedMeetingSummary"));
const OAuthConsent = lazy(() => import("@/pages/OAuthConsent/OAuthConsent"));

/**
 * Public share links: anyone holding the link opens the page without signing in. The OAuth
 * consent page is public too and sends a signed-out visitor to sign in itself.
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
      <Route path="/oauth/consent" element={<OAuthConsent />} />
    </>
  );
}
