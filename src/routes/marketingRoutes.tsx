import { Navigate, Route } from "react-router-dom";

/**
 * The marketing pages (`/`, `/testimonials`, `/white-label`, `/academy`) are the site app in the
 * landing-pages repo; vercel.json rewrites them to it on aios.co.il and staging.aios.co.il. Where
 * no rewrite applies (a branch Preview), `/` opens sign-in, which sends a signed-in visitor home.
 */
export function marketingRoutes() {
  return <Route path="/" element={<Navigate to="/auth" replace />} />;
}
