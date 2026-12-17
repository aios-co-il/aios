-- Shopify store integration (mirrors WooCommerce on social_media_wordpress_sites + woocommerce_* tables).

CREATE TABLE IF NOT EXISTS public.shopify_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  shop_domain text NOT NULL,
  store_name text,
  admin_access_token text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sync_enabled boolean NOT NULL DEFAULT false,
  last_sync_at timestamptz,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shopify_stores_tenant_shop_domain_key UNIQUE (tenant_id, shop_domain)
);

CREATE INDEX idx_shopify_stores_tenant ON public.shopify_stores(tenant_id);
CREATE INDEX idx_shopify_stores_client ON public.shopify_stores(client_id);
CREATE INDEX idx_shopify_stores_agency ON public.shopify_stores(agency_id);

CREATE TABLE IF NOT EXISTS public.shopify_stores_shared_tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  shared_by uuid REFERENCES auth.users(id),
  shared_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shopify_stores_shared_tenants_store_tenant_key UNIQUE (store_id, tenant_id)
);

CREATE INDEX idx_shopify_stores_shared_store ON public.shopify_stores_shared_tenants(store_id);
CREATE INDEX idx_shopify_stores_shared_tenant ON public.shopify_stores_shared_tenants(tenant_id);

CREATE TABLE IF NOT EXISTS public.shopify_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  shopify_order_id bigint NOT NULL,
  order_number text,
  status text,
  financial_status text,
  fulfillment_status text,
  currency text,
  total numeric DEFAULT 0,
  subtotal numeric DEFAULT 0,
  total_tax numeric DEFAULT 0,
  shipping_total numeric DEFAULT 0,
  discount_total numeric DEFAULT 0,
  customer_id bigint,
  customer_email text,
  customer_first_name text,
  customer_last_name text,
  customer_phone text,
  billing jsonb DEFAULT '{}'::jsonb,
  shipping jsonb DEFAULT '{}'::jsonb,
  line_items jsonb DEFAULT '[]'::jsonb,
  payment_method text,
  payment_method_title text,
  date_created timestamptz,
  date_modified timestamptz,
  date_completed timestamptz,
  date_paid timestamptz,
  raw_data jsonb DEFAULT '{}'::jsonb,
  attribution jsonb,
  synced_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT shopify_orders_store_order_key UNIQUE (store_id, shopify_order_id)
);

CREATE INDEX idx_shopify_orders_tenant ON public.shopify_orders(tenant_id);
CREATE INDEX idx_shopify_orders_store ON public.shopify_orders(store_id);
CREATE INDEX idx_shopify_orders_date ON public.shopify_orders(date_created DESC);
CREATE INDEX idx_shopify_orders_attribution_label ON public.shopify_orders((attribution ->> 'label'))
  WHERE attribution IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.shopify_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  shopify_product_id bigint NOT NULL,
  name text,
  slug text,
  status text,
  type text,
  sku text,
  price numeric,
  regular_price numeric,
  sale_price numeric,
  stock_quantity integer,
  stock_status text,
  total_sales integer DEFAULT 0,
  categories jsonb DEFAULT '[]'::jsonb,
  images jsonb DEFAULT '[]'::jsonb,
  raw_data jsonb DEFAULT '{}'::jsonb,
  synced_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT shopify_products_store_product_key UNIQUE (store_id, shopify_product_id)
);

CREATE INDEX idx_shopify_products_tenant ON public.shopify_products(tenant_id);
CREATE INDEX idx_shopify_products_store ON public.shopify_products(store_id);

CREATE TABLE IF NOT EXISTS public.shopify_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  shopify_customer_id bigint NOT NULL,
  email text,
  first_name text,
  last_name text,
  username text,
  role text,
  orders_count integer DEFAULT 0,
  total_spent numeric DEFAULT 0,
  avatar_url text,
  billing jsonb DEFAULT '{}'::jsonb,
  shipping jsonb DEFAULT '{}'::jsonb,
  raw_data jsonb DEFAULT '{}'::jsonb,
  synced_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT shopify_customers_store_customer_key UNIQUE (store_id, shopify_customer_id)
);

CREATE INDEX idx_shopify_customers_tenant ON public.shopify_customers(tenant_id);
CREATE INDEX idx_shopify_customers_store ON public.shopify_customers(store_id);

CREATE TABLE IF NOT EXISTS public.shopify_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running',
  orders_synced integer DEFAULT 0,
  products_synced integer DEFAULT 0,
  customers_synced integer DEFAULT 0,
  error_message text,
  started_at timestamptz DEFAULT now(),
  finished_at timestamptz
);

CREATE INDEX idx_shopify_sync_log_tenant ON public.shopify_sync_log(tenant_id);
CREATE INDEX idx_shopify_sync_log_store ON public.shopify_sync_log(store_id, started_at DESC);

-- RLS: shopify_stores — members read; owners/admins manage credentials.
ALTER TABLE public.shopify_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopify_stores_shared_tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopify_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopify_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopify_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopify_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY shopify_stores_tenant_select ON public.shopify_stores
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR tenant_id IN (
      SELECT tenant_id FROM public.tenant_users WHERE user_id = auth.uid()
    )
  );

CREATE POLICY shopify_stores_agency_cross_tenant_select ON public.shopify_stores
  FOR SELECT TO authenticated
  USING (
  agency_id IS NOT NULL
  AND public.user_has_cross_tenant_agency_access(auth.uid(), agency_id)
  );

CREATE POLICY shopify_stores_client_select ON public.shopify_stores
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      client_id IS NOT NULL
      AND public.user_can_access_client(auth.uid(), client_id)
    )
  );

CREATE POLICY shopify_stores_shared_select ON public.shopify_stores
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shopify_stores_shared_tenants ss
      WHERE ss.store_id = shopify_stores.id
        AND ss.tenant_id IN (
          SELECT tenant_id FROM public.tenant_users WHERE user_id = auth.uid()
        )
    )
  );

CREATE POLICY shopify_stores_tenant_managers_write ON public.shopify_stores
  FOR ALL TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (
      tenant_id = public.get_effective_tenant_id()
      AND (
        public.has_role(auth.uid(), 'owner'::public.app_role)
        OR public.has_role(auth.uid(), 'agency_owner'::public.app_role)
        OR public.has_role(auth.uid(), 'team_manager'::public.app_role)
        OR EXISTS (
          SELECT 1 FROM public.tenant_users tu
          WHERE tu.user_id = auth.uid()
            AND tu.tenant_id = shopify_stores.tenant_id
            AND tu.role IN ('owner', 'agency_owner', 'team_manager')
        )
      )
    )
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      tenant_id = public.get_effective_tenant_id()
      AND (
        public.has_role(auth.uid(), 'owner'::public.app_role)
        OR public.has_role(auth.uid(), 'agency_owner'::public.app_role)
        OR public.has_role(auth.uid(), 'team_manager'::public.app_role)
        OR EXISTS (
          SELECT 1 FROM public.tenant_users tu
          WHERE tu.user_id = auth.uid()
            AND tu.tenant_id = shopify_stores.tenant_id
            AND tu.role IN ('owner', 'agency_owner', 'team_manager')
        )
      )
    )
  );

CREATE POLICY shopify_stores_shared_tenants_manage ON public.shopify_stores_shared_tenants
  FOR ALL TO authenticated
  USING (
    tenant_id IN (SELECT tu.tenant_id FROM public.tenant_users tu WHERE tu.user_id = auth.uid())
  )
  WITH CHECK (
    tenant_id IN (SELECT tu.tenant_id FROM public.tenant_users tu WHERE tu.user_id = auth.uid())
  );

-- Synced catalog: tenant members + client/agency scoped reads (writes via service role only).
CREATE POLICY shopify_orders_tenant_isolation ON public.shopify_orders
  USING (tenant_id = public.get_effective_tenant_id());

CREATE POLICY shopify_products_tenant_isolation ON public.shopify_products
  USING (tenant_id = public.get_effective_tenant_id());

CREATE POLICY shopify_customers_tenant_isolation ON public.shopify_customers
  USING (tenant_id = public.get_effective_tenant_id());

CREATE POLICY shopify_sync_log_tenant_isolation ON public.shopify_sync_log
  USING (tenant_id = public.get_effective_tenant_id());

CREATE POLICY shopify_orders_client_select ON public.shopify_orders
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shopify_stores s
      WHERE s.id = shopify_orders.store_id
        AND s.client_id IS NOT NULL
        AND public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

CREATE POLICY shopify_orders_agency_cross_tenant_select ON public.shopify_orders
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.shopify_stores s
      WHERE s.id = shopify_orders.store_id
        AND s.agency_id IS NOT NULL
        AND public.user_has_cross_tenant_agency_access(auth.uid(), s.agency_id)
    )
  );

CREATE POLICY shopify_products_client_select ON public.shopify_products
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shopify_stores s
      WHERE s.id = shopify_products.store_id
        AND s.client_id IS NOT NULL
        AND public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

CREATE POLICY shopify_customers_client_select ON public.shopify_customers
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shopify_stores s
      WHERE s.id = shopify_customers.store_id
        AND s.client_id IS NOT NULL
        AND public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

CREATE POLICY shopify_sync_log_client_select ON public.shopify_sync_log
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.shopify_stores s
      WHERE s.id = shopify_sync_log.store_id
        AND s.client_id IS NOT NULL
        AND public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

REVOKE ALL ON public.shopify_stores FROM anon;
REVOKE ALL ON public.shopify_stores_shared_tenants FROM anon;
REVOKE ALL ON public.shopify_orders FROM anon;
REVOKE ALL ON public.shopify_products FROM anon;
REVOKE ALL ON public.shopify_customers FROM anon;
REVOKE ALL ON public.shopify_sync_log FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopify_stores TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopify_stores_shared_tenants TO authenticated;
GRANT SELECT ON public.shopify_orders TO authenticated;
GRANT SELECT ON public.shopify_products TO authenticated;
GRANT SELECT ON public.shopify_customers TO authenticated;
GRANT SELECT ON public.shopify_sync_log TO authenticated;

GRANT ALL ON public.shopify_stores TO service_role;
GRANT ALL ON public.shopify_stores_shared_tenants TO service_role;
GRANT ALL ON public.shopify_orders TO service_role;
GRANT ALL ON public.shopify_products TO service_role;
GRANT ALL ON public.shopify_customers TO service_role;
GRANT ALL ON public.shopify_sync_log TO service_role;

-- New tables created after run_ddl_once client-privilege sweep must match the same policy.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_stores FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_stores_shared_tenants FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_orders FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_products FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_customers FROM PUBLIC, anon, authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.shopify_sync_log FROM PUBLIC, anon, authenticated;

-- Twice-daily Shopify sync (mirrors WooCommerce cadence; skips when Vault/cron missing).
DO $$
BEGIN
  IF to_regclass('cron.job') IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RAISE NOTICE 'sync-shopify-twice-daily cron: pg_cron or vault not installed, skipped';
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'sync-shopify-twice-daily'
       OR command ~ '/functions/v1/cron-sync-shopify([^A-Za-z0-9_-]|$)'
  ) THEN
    RAISE NOTICE 'sync-shopify-twice-daily cron: job already exists, left unchanged';
    RETURN;
  END IF;

  IF (SELECT count(*) FROM vault.secrets
      WHERE name IN ('project_url', 'service_role_key')) < 2 THEN
    RAISE NOTICE 'sync-shopify-twice-daily cron: vault secrets missing, skipped';
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'sync-shopify-twice-daily',
    '50 4,11 * * *',
    $cron$
      SELECT net.http_post(
        url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
               || '/functions/v1/cron-sync-shopify',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (
            SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 300000
      );
    $cron$
  );
END;
$$;