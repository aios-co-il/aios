import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/** The service-role client every step of this function writes through. */
export type AdminClient = ReturnType<typeof createClient>;

/** The article JSON as the model returns it; every field is checked before use. */
export type GeneratedArticle = {
  title?: unknown;
  excerpt?: unknown;
  content?: unknown;
  faq?: unknown;
  infographic?: unknown;
  hero_image_prompt?: unknown;
  inline_image_prompt?: unknown;
  image_alt?: unknown;
};

/** A stored article image: its public proxy address and the prompt that made it. */
export type ArticleImage = { url: string; prompt: string };

/** A `publishing_articles` row as the handler selects it. */
export type ArticleRow = {
  id: string;
  tenant_id: string;
  client_id: string | null;
  customer_name: string | null;
  primary_keyword: string;
  proposed_topic: string | null;
  target_url: string | null;
  category: string | null;
  site_id: string | null;
  status: string | null;
  title: string | null;
  excerpt: string | null;
  content: unknown;
};

/** The outcome of one article in the response's `results`. */
export type ItemResult = { id: string; ok: boolean; error?: string };
