import {
  ClosingSection,
  PartnersStrip,
} from "@/components/Landing/ClosingSections";
import { HeroSection } from "@/components/Landing/HeroSection";
import {
  FaqSection,
  FounderSection,
  VideoSection,
} from "@/components/Landing/ProofSections";
import { PublicPage } from "@/components/Landing/PublicPage";
import {
  ProblemSection,
  StepsSection,
  TogetherSection,
} from "@/components/Landing/StorySections";
import { SystemSection } from "@/components/Landing/SystemSection";
import { HOME_FAQS } from "@/components/Landing/landingContent";
import { useSignedInRedirect } from "@/components/Landing/useSignedInRedirect";

/** Public homepage (aios.co.il). Styled only with theme tokens. */
export default function Landing() {
  useSignedInRedirect();

  return (
    <PublicPage>
      <HeroSection />
      <ProblemSection />
      <TogetherSection />
      <SystemSection />
      <VideoSection />
      <FounderSection />
      <StepsSection />
      <PartnersStrip />
      <FaqSection faqs={HOME_FAQS} />
      <ClosingSection
        title={
          <>
            בוא נבנה לך עסק
            <br />
            שנותן לך <span className="text-primary">חופש</span>.
          </>
        }
        lead="שיחת היכרות של 20 דקות. תצא ממנה עם תמונה ברורה של מה אפשר לשחרר ממך."
      />
    </PublicPage>
  );
}
