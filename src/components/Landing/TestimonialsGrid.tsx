import { CLIENT_NAMES, TESTIMONIALS, type Testimonial } from "./testimonials";

/** Client videos that play in place, and the names of more clients. */
export function TestimonialsGrid() {
  return (
    <section className="border-t bg-card">
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6">
        <div className="grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {TESTIMONIALS.map((testimonial) => (
            <TestimonialCard key={testimonial.slug} testimonial={testimonial} />
          ))}
        </div>
        <ul className="mt-12 flex flex-wrap items-center gap-x-9 gap-y-3 border-t pt-6">
          <li className="text-sm text-muted-foreground">מבין הלקוחות שלנו:</li>
          {CLIENT_NAMES.map((name) => (
            <li key={name} className="text-lg font-bold text-muted-foreground">
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** One client's video with their name and a line from it. */
function TestimonialCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <figure className="flex flex-col gap-3.5">
      <video
        controls
        playsInline
        preload="none"
        poster={`/landing/testimonial-${testimonial.slug}.jpg`}
        src={`/landing/testimonial-${testimonial.slug}.mp4`}
        aria-label={`סרטון המלצה של ${testimonial.name}`}
        className="aspect-square w-full rounded-2xl bg-foreground object-cover"
      />
      <figcaption className="text-xl font-black">{testimonial.name}</figcaption>
      <blockquote className="leading-relaxed">"{testimonial.quote}"</blockquote>
    </figure>
  );
}
