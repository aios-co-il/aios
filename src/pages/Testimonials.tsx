import { FreedomClosing } from "@/components/Landing/ClosingSections";
import { PageHero } from "@/components/Landing/PageHero";
import { PublicPage } from "@/components/Landing/PublicPage";
import { BrandDot } from "@/components/Landing/SectionHeading";
import { TestimonialsGrid } from "@/components/Landing/TestimonialsGrid";

/** Public testimonials page (aios.co.il/testimonials). */
export default function Testimonials() {
  return (
    <PublicPage>
      <PageHero
        kicker="הניסיון שמאחורי AIOS"
        title={
          <>
            לקוחות מספרים
            <br />
            על העבודה איתנו
            <BrandDot />
          </>
        }
        lead="AIOS חדשה, אבל הצוות שמאחוריה לא. ההמלצות כאן הן על דוד ועל מרקטינג קפטן, האנשים שמנהלים את השיווק שלך גם ב-AIOS."
      />
      <TestimonialsGrid />
      <FreedomClosing />
    </PublicPage>
  );
}
