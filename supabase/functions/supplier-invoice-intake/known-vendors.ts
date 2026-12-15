import type { SupplierType } from "./suppliers.ts";

/** Vendors whose invoices come often, by the sender domains and names they use. */
export const KNOWN_VENDORS: Array<{
  name: string;
  type: SupplierType;
  domains: Array<string>;
  names: Array<string>;
}> = [
  {
    name: "Vercel",
    type: "software",
    domains: ["vercel.com"],
    names: ["vercel"],
  },
  {
    name: "Supabase",
    type: "software",
    domains: ["supabase.com", "supabase.io"],
    names: ["supabase"],
  },
  {
    name: "Make",
    type: "software",
    domains: ["make.com", "integromat.com"],
    names: ["make.com", "celonis", "integromat"],
  },
  {
    name: "ElevenLabs",
    type: "software",
    domains: ["elevenlabs.io"],
    names: ["elevenlabs", "eleven labs"],
  },
  {
    name: "Ahrefs",
    type: "software",
    domains: ["ahrefs.com"],
    names: ["ahrefs"],
  },
  {
    name: "Cloudways",
    type: "software",
    domains: ["cloudways.com"],
    names: ["cloudways"],
  },
  {
    name: "OpenAI",
    type: "software",
    domains: ["openai.com"],
    names: ["openai"],
  },
  {
    name: "Anthropic",
    type: "software",
    domains: ["anthropic.com"],
    names: ["anthropic"],
  },
  {
    name: "GitHub",
    type: "software",
    domains: ["github.com"],
    names: ["github"],
  },
  {
    name: "Google Workspace",
    type: "software",
    domains: [],
    names: ["google workspace", "google cloud"],
  },
  {
    name: "Meta",
    type: "advertising",
    domains: ["facebookmail.com", "meta.com", "facebook.com"],
    names: ["meta platforms", "facebook ads", "meta ads", "facebook"],
  },
  {
    name: "Google Ads",
    type: "advertising",
    domains: [],
    names: ["google ads", "google adwords"],
  },
];

/** Senders that bill on behalf of many vendors: their address never names the supplier. */
export const SHARED_SENDER_DOMAINS = [
  "stripe.com",
  "paddle.com",
  "paypal.com",
  "fastspring.com",
  "chargebee.com",
  "google.com",
];
