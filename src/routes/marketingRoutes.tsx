import { Route } from "react-router-dom";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

const Academy = lazyWithRetry(() => import("@/pages/Academy"));
const AcademyLesson = lazyWithRetry(() => import("@/pages/AcademyLesson"));
const Landing = lazyWithRetry(() => import("@/pages/Landing"));
const Testimonials = lazyWithRetry(() => import("@/pages/Testimonials"));
const WhiteLabel = lazyWithRetry(() => import("@/pages/WhiteLabel"));

/** Public marketing pages: the homepage and its inner pages. */
export function marketingRoutes() {
  return (
    <>
      <Route path="/" element={<Landing />} />
      <Route path="/testimonials" element={<Testimonials />} />
      <Route path="/academy" element={<Academy />} />
      <Route path="/academy/:slug" element={<AcademyLesson />} />
      <Route path="/white-label" element={<WhiteLabel />} />
    </>
  );
}
