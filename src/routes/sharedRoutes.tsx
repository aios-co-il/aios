import { Route } from "react-router-dom";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

const SharedDashboard = lazy(() => import("@/pages/SharedDashboard"));
const SharedTable = lazy(() => import("@/pages/SharedTable"));
const SharedSeoMonthly = lazy(() => import("@/pages/SharedSeoMonthly"));
const SharedMeetingSummary = lazy(() => import("@/pages/SharedMeetingSummary"));

/** Public share links: anyone holding the link opens the page without signing in. */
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
    </>
  );
}
