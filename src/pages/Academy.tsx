import { LessonList } from "@/components/Landing/AcademySections";
import { FreedomClosing } from "@/components/Landing/ClosingSections";
import { PageHero } from "@/components/Landing/PageHero";
import { PublicPage } from "@/components/Landing/PublicPage";
import { BrandDot } from "@/components/Landing/SectionHeading";
import { usePageTitle } from "@/components/Landing/usePageTitle";

/** Public academy page (aios.co.il/academy): MiniMe's lessons. */
export default function Academy() {
  usePageTitle("האקדמיה של MiniMe: שיווק ומכירות בכמה דקות | AIOS");

  return (
    <PublicPage>
      <PageHero
        kicker="האקדמיה של MiniMe"
        title={
          <>
            שיווק ומכירות
            <br />
            בכמה דקות
            <BrandDot />
          </>
        }
        lead="שיעורים קצרים וממוקדים לבעלי עסקים. בכל שיעור סרטון קצר של MiniMe, מאמר שמרחיב, ודבר אחד לעשות עוד היום."
      />
      <LessonList />
      <FreedomClosing />
    </PublicPage>
  );
}
