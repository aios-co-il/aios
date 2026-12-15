/** The header, the footer and what surrounds every post. */
import type { ChromeDocument, ThemeDocument } from "../documents.ts";
import { FREEDOM_CLOSING } from "./shared.ts";

/** Navigation, the WhatsApp button and the footer. */
export const SITE_CHROME: ChromeDocument = {
  nav: [
    { label: "הגישה", href: "/#together" },
    { label: "המערכת", href: "/#system" },
    { label: "איך מתחילים", href: "/#workflow" },
    { label: "אקדמיה", href: "/academy" },
    { label: "המלצות", href: "/testimonials" },
    { label: "לסוכנויות ויועצים", href: "/white-label" },
  ],
  login: { label: "התחברות", href: "/auth" },
  talkLabel: "דברו עם MiniMe",
  whatsapp: {
    phone: "972507677613",
    message: "שלום, הגעתי מאתר AIOS ואשמח לשמוע פרטים.",
  },
  tagline: "בונים עסק שנותן לך חופש",
  footer: [
    { label: "אקדמיה", href: "/academy" },
    { label: "המלצות", href: "/testimonials" },
    { label: "לסוכנויות ויועצים", href: "/white-label" },
    { label: "שאלות ותשובות", href: "/#faq" },
    { label: "מדיניות פרטיות", href: "/privacy" },
    { label: "תנאי שימוש", href: "/terms" },
  ],
  post: {
    kicker: "האקדמיה של MiniMe",
    actionLabel: "מה עושים עכשיו",
    back: { label: "→ לכל השיעורים", href: "/academy" },
    closing: FREEDOM_CLOSING.props,
  },
};

/** The AIOS brand: its five colors, Heebo, and the sizes the pages use today. */
export const SITE_THEME: ThemeDocument = {
  colors: {
    ink: "#0A1526",
    accent: "#40CE80",
    accentSoft: "#E3FAE0",
    neutral: "#B9C0CC",
    highlight: "#F5F64A",
  },
  fonts: { heading: "Heebo", body: `Heebo` },
  type: {
    h1: { mobile: 3, desktop: 4.5 },
    h2: { mobile: 2.25, desktop: 3 },
    h3: { mobile: 1.5, desktop: 1.5 },
    body: 1.125,
  },
  radius: 1,
};
