-- Site CMS, phase 6 (docs/site-cms-plan.md §3.4, §3.5): short-lived links that show a site's drafts.
--
-- site-editor's preview_link stores the SHA-256 of a random token here; site-feed returns the
-- drafts instead of the published content to a request that carries an unexpired token for that
-- site. Only the hash is stored, so a database read cannot replay a link. A table instead of a
-- signed token keeps this working on secretless Preview branches.
--
-- Only the service role reaches the table. No data changes.

CREATE TABLE public.site_preview_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  token_hash text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT site_preview_tokens_site_fkey FOREIGN KEY (site_id, tenant_id)
    REFERENCES public.site_sites (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT site_preview_tokens_tenant_hash_key UNIQUE (tenant_id, token_hash)
);

COMMENT ON TABLE public.site_preview_tokens IS
  'Hashes of short-lived draft-preview links for a site (site-editor preview_link, read by site-feed).';

-- Serves site-feed's lookup of a token, which knows the site but not the tenant.
CREATE INDEX site_preview_tokens_hash_idx ON public.site_preview_tokens (token_hash);

-- RLS on with no policy: only the service role reaches the table.
ALTER TABLE public.site_preview_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_preview_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.site_preview_tokens TO service_role;
