import { LineList } from "./LineList";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import { PointColumn } from "./StorySections";
import {
  PARTNER_AUDIENCES,
  PARTNER_MODELS,
  PARTNER_STEPS,
  type PartnerOffer,
} from "./whiteLabelContent";

/** The system under the partner's brand, and marketing run in their name. */
export function PartnerModelsSection() {
  return (
    <section
      id="models"
      className="contrast-surface dark bg-background text-foreground"
    >
      <Reveal className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <SectionHeading
          title="שתי דרכים לעבוד איתנו."
          subtitle="אפשר אחת, אפשר את שתיהן."
        />
        <OfferColumns offers={PARTNER_MODELS} />
      </Reveal>
    </section>
  );
}

/** Who the partnership fits and what each side gains. */
export function PartnerAudiencesSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
      <Reveal>
        <SectionHeading title="למי זה מתאים." subtitle="ומה כל אחד מרוויח." />
        <OfferColumns offers={PARTNER_AUDIENCES} />
      </Reveal>
    </section>
  );
}

/** Three steps from the first call to adding clients. */
export function PartnerStepsSection() {
  return (
    <section className="border-t">
      <Reveal className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <SectionHeading title="איך מתחילים." subtitle="שלושה צעדים." />
        <LineList lines={PARTNER_STEPS} numbered />
      </Reveal>
    </section>
  );
}

/** Two offers side by side. */
function OfferColumns({ offers }: { offers: Array<PartnerOffer> }) {
  return (
    <div className="mt-12 grid gap-12 md:grid-cols-2">
      {offers.map((offer) => (
        <PointColumn
          key={offer.title}
          title={offer.title}
          lead={offer.lead}
          points={offer.points}
        />
      ))}
    </div>
  );
}
