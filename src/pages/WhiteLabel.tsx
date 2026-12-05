import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClosingSection } from "@/components/Landing/ClosingSections";
import { TalkButton } from "@/components/Landing/LandingNav";
import { PageHero } from "@/components/Landing/PageHero";
import { FaqSection } from "@/components/Landing/ProofSections";
import { PublicPage } from "@/components/Landing/PublicPage";
import { BrandDot } from "@/components/Landing/SectionHeading";
import {
  PartnerAudiencesSection,
  PartnerModelsSection,
  PartnerStepsSection,
} from "@/components/Landing/WhiteLabelSections";
import { PARTNER_FAQS } from "@/components/Landing/whiteLabelContent";

/** Public page for agencies and business consultants
 *  (aios.co.il/white-label). */
export default function WhiteLabel() {
  return (
    <PublicPage>
      <PageHero
        kicker="לסוכנויות שיווק וליועצים עסקיים"
        title={
          <>
            המערכת שלנו.
            <br />
            השם <span className="text-primary">שלך</span>
            <BrandDot />
          </>
        }
        lead="אנחנו לא מנהלים שיווק רק ללקוחות שלנו. אנחנו מנהלים גם בשמך: AIOS במיתוג שלך, וצוות מנהלי שיווק שעובד מאחורי הקלעים בשביל הלקוחות שלך."
      >
        <TalkButton size="lg" label="בוא נדבר על שיתוף פעולה" />
        <Button asChild size="lg" variant="secondary">
          <a href="#models">
            איך זה עובד
            <ArrowDown />
          </a>
        </Button>
      </PageHero>
      <PartnerModelsSection />
      <PartnerAudiencesSection />
      <PartnerStepsSection />
      <FaqSection faqs={PARTNER_FAQS} />
      <ClosingSection
        title={
          <>
            המערכת שלנו.
            <br />
            השם <span className="text-primary">שלך</span>.
          </>
        }
        lead="שיחת היכרות של 20 דקות, ונראה אם ואיך זה מתאים לסוכנות או לייעוץ שלך."
      />
    </PublicPage>
  );
}
