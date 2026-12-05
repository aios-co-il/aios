import { Route } from "react-router-dom";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

const Landing = lazyWithRetry(() => import("@/pages/Landing"));
const Testimonials = lazyWithRetry(() => import("@/pages/Testimonials"));
const WhiteLabel = lazyWithRetry(() => import("@/pages/WhiteLabel"));

/** Public marketing pages: the homepage and its two inner pages. */
export function marketingRoutes() {
  return (
    <>
      <Route path="/" element={<Landing />} />
      <Route path="/testimonials" element={<Testimonials />} />
      <Route path="/white-label" element={<WhiteLabel />} />
    </>
  );
}
