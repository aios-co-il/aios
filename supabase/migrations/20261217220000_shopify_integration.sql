-- Shopify store integration (mirrors WooCommerce on social_media_wordpress_sites + woocommerce_* tables).
-- Admin API tokens live in shopify_store_secrets (service role only); the browser never reads them.

-- ---- Connection ----
create table if not exists public.shopify_stores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  shop_domain text not null,
  store_name text,
  is_active boolean not null default true,
  sync_enabled boolean not null default true,
  client_id uuid references public.clients (id) on delete set null,
  agency_id uuid references public.agencies (id) on delete set null,
  last_sync_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shopify_stores_tenant_domain_key unique (tenant_id, shop_domain)
);

comment on table public.shopify_stores is
  'Per-tenant Shopify shops for order/product sync and dashboard revenue (WooCommerce parallel).';

create index if not exists idx_shopify_stores_tenant on public.shopify_stores (tenant_id);
create index if not exists idx_shopify_stores_client on public.shopify_stores (client_id);
create index if not exists idx_shopify_stores_agency on public.shopify_stores (agency_id);

-- Credentials: service role only (never exposed to anon/authenticated).
create table if not exists public.shopify_store_secrets (
  store_id uuid primary key references public.shopify_stores (id) on delete cascade,
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  admin_access_token text not null,
  updated_at timestamptz not null default now()
);

comment on table public.shopify_store_secrets is
  'Shopify Admin API access tokens. Service role only.';

alter table public.shopify_store_secrets enable row level security;
revoke all on table public.shopify_store_secrets from public, anon, authenticated;
grant all on table public.shopify_store_secrets to service_role;

create table if not exists public.shopify_stores_shared_tenants (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.shopify_stores (id) on delete cascade,
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  shared_by uuid references auth.users (id),
  shared_at timestamptz not null default now(),
  constraint shopify_stores_shared_tenants_store_tenant_key unique (store_id, tenant_id)
);

create index if not exists idx_shopify_stores_shared_store on public.shopify_stores_shared_tenants (store_id);
create index if not exists idx_shopify_stores_shared_tenant on public.shopify_stores_shared_tenants (tenant_id);

-- ---- Synced data ----
create table if not exists public.shopify_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  store_id uuid not null references public.shopify_stores (id) on delete cascade,
  shopify_order_id bigint not null,
  order_number text,
  status text,
  financial_status text,
  fulfillment_status text,
  currency text,
  total numeric default 0,
  subtotal numeric default 0,
  total_tax numeric default 0,
  total_discounts numeric default 0,
  total_shipping numeric default 0,
  customer_id bigint,
  customer_email text,
  customer_first_name text,
  customer_last_name text,
  customer_phone text,
  billing jsonb default '{}'::jsonb,
  shipping jsonb default '{}'::jsonb,
  line_items jsonb default '[]'::jsonb,
  payment_method text,
  date_created timestamptz,
  date_modified timestamptz,
  date_paid timestamptz,
  date_completed timestamptz,
  attribution jsonb,
  raw_data jsonb default '{}'::jsonb,
  synced_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint shopify_orders_store_order_key unique (store_id, shopify_order_id)
);

create index if not exists idx_shopify_orders_tenant on public.shopify_orders (tenant_id);
create index if not exists idx_shopify_orders_store on public.shopify_orders (store_id);
create index if not exists idx_shopify_orders_date on public.shopify_orders (date_created desc);
create index if not exists idx_shopify_orders_attribution_label
  on public.shopify_orders ((attribution ->> 'label'::text))
  where attribution is not null;

create table if not exists public.shopify_products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  store_id uuid not null references public.shopify_stores (id) on delete cascade,
  shopify_product_id bigint not null,
  title text,
  handle text,
  status text,
  product_type text,
  vendor text,
  sku text,
  price numeric,
  compare_at_price numeric,
  inventory_quantity integer,
  total_sales integer default 0,
  images jsonb default '[]'::jsonb,
  raw_data jsonb default '{}'::jsonb,
  synced_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint shopify_products_store_product_key unique (store_id, shopify_product_id)
);

create index if not exists idx_shopify_products_tenant on public.shopify_products (tenant_id);
create index if not exists idx_shopify_products_store on public.shopify_products (store_id);

create table if not exists public.shopify_customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  store_id uuid not null references public.shopify_stores (id) on delete cascade,
  shopify_customer_id bigint not null,
  email text,
  first_name text,
  last_name text,
  phone text,
  orders_count integer default 0,
  total_spent numeric default 0,
  raw_data jsonb default '{}'::jsonb,
  synced_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint shopify_customers_store_customer_key unique (store_id, shopify_customer_id)
);

create index if not exists idx_shopify_customers_tenant on public.shopify_customers (tenant_id);

create table if not exists public.shopify_sync_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  store_id uuid not null references public.shopify_stores (id) on delete cascade,
  status text not null default 'running',
  orders_synced integer default 0,
  products_synced integer default 0,
  customers_synced integer default 0,
  error_message text,
  started_at timestamptz default now(),
  finished_at timestamptz
);

create index if not exists idx_shopify_sync_log_tenant on public.shopify_sync_log (tenant_id);

-- Same roles as manage-shopify-store (edge requireIntegrationManager).
create or replace function public.user_can_manage_shopify_store(
  p_user uuid,
  p_tenant_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin(p_user)
    or exists (
      select 1
      from public.user_roles ur
      where ur.user_id = p_user
        and ur.tenant_id = p_tenant_id
        and ur.role::text = any (
          array['owner'::text, 'agency_owner'::text, 'team_manager'::text]
        )
    )
    or exists (
      select 1
      from public.tenant_users tu
      where tu.user_id = p_user
        and tu.tenant_id = p_tenant_id
        and tu.role::text = any (array['owner'::text, 'agency_owner'::text])
    );
$$;

revoke all on function public.user_can_manage_shopify_store(uuid, uuid) from public;
grant execute on function public.user_can_manage_shopify_store(uuid, uuid)
  to authenticated, service_role;

-- ---- RLS: stores ----
alter table public.shopify_stores enable row level security;

-- Members of the owning tenant can read store metadata (not secrets).
create policy shopify_stores_tenant_select on public.shopify_stores
  for select to authenticated
  using (
    tenant_id in (
      select tenant_users.tenant_id from public.tenant_users
      where tenant_users.user_id = auth.uid()
    )
  );

-- Owners / managers connect and disconnect (write); members read only.
create policy shopify_stores_managers_write on public.shopify_stores
  for all to authenticated
  using (
    public.is_super_admin(auth.uid())
    or (
      tenant_id = public.get_effective_tenant_id()
      and public.user_can_manage_shopify_store(auth.uid(), shopify_stores.tenant_id)
    )
  )
  with check (
    public.is_super_admin(auth.uid())
    or (
      tenant_id = public.get_effective_tenant_id()
      and public.user_can_manage_shopify_store(auth.uid(), shopify_stores.tenant_id)
    )
  );

create policy shopify_stores_client_select on public.shopify_stores
  for select to authenticated
  using (
    public.is_super_admin(auth.uid())
    or (
      client_id is not null
      and public.user_can_access_client(auth.uid(), client_id)
    )
  );

create policy shopify_stores_agency_cross_tenant on public.shopify_stores
  for select to authenticated
  using (
    agency_id is not null
    and public.user_has_cross_tenant_agency_access(auth.uid(), agency_id)
  );

create policy shopify_stores_shared_select on public.shopify_stores
  for select to authenticated
  using (
    public.is_super_admin(auth.uid())
    or id in (
      select ss.store_id from public.shopify_stores_shared_tenants ss
      where ss.tenant_id in (
        select tenant_users.tenant_id from public.tenant_users
        where tenant_users.user_id = auth.uid()
      )
    )
  );

alter table public.shopify_stores_shared_tenants enable row level security;

create policy shopify_stores_shared_manage on public.shopify_stores_shared_tenants
  for all to authenticated
  using (
    tenant_id in (
      select tu.tenant_id from public.tenant_users tu
      where tu.user_id = auth.uid()
    )
  )
  with check (
    tenant_id in (
      select tu.tenant_id from public.tenant_users tu
      where tu.user_id = auth.uid()
    )
  );

-- ---- RLS: synced entities (mirror woocommerce_*) ----
alter table public.shopify_orders enable row level security;
alter table public.shopify_products enable row level security;
alter table public.shopify_customers enable row level security;
alter table public.shopify_sync_log enable row level security;

create policy shopify_orders_tenant on public.shopify_orders
  using (tenant_id = public.get_effective_tenant_id());

create policy shopify_orders_agency_cross on public.shopify_orders
  for select to authenticated
  using (exists (
    select 1 from public.shopify_stores s
    where s.id = shopify_orders.store_id
      and s.agency_id is not null
      and public.user_has_cross_tenant_agency_access(auth.uid(), s.agency_id)
  ));

create policy shopify_orders_client_select on public.shopify_orders
  for select to authenticated
  using (
    public.is_super_admin(auth.uid())
    or exists (
      select 1 from public.shopify_stores s
      where s.id = shopify_orders.store_id
        and s.client_id is not null
        and public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

create policy shopify_products_tenant on public.shopify_products
  using (tenant_id = public.get_effective_tenant_id());

create policy shopify_products_client_select on public.shopify_products
  for select to authenticated
  using (
    public.is_super_admin(auth.uid())
    or exists (
      select 1 from public.shopify_stores s
      where s.id = shopify_products.store_id
        and s.client_id is not null
        and public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

create policy shopify_customers_tenant on public.shopify_customers
  using (tenant_id = public.get_effective_tenant_id());

create policy shopify_customers_client_select on public.shopify_customers
  for select to authenticated
  using (
    public.is_super_admin(auth.uid())
    or exists (
      select 1 from public.shopify_stores s
      where s.id = shopify_customers.store_id
        and s.client_id is not null
        and public.user_can_access_client(auth.uid(), s.client_id)
    )
  );

create policy shopify_sync_log_tenant on public.shopify_sync_log
  using (tenant_id = public.get_effective_tenant_id());

grant select, insert, update, delete on public.shopify_stores to authenticated, service_role;
grant select on public.shopify_orders, public.shopify_products, public.shopify_customers, public.shopify_sync_log
  to authenticated;
grant select, insert, update, delete on public.shopify_stores_shared_tenants to authenticated, service_role;
grant all on public.shopify_orders, public.shopify_products, public.shopify_customers, public.shopify_sync_log,
  public.shopify_stores, public.shopify_stores_shared_tenants to service_role;

-- New tables must not grant TRUNCATE to client roles (public_client_role_table_grants.sql).
revoke truncate, references, trigger on table
  public.shopify_stores,
  public.shopify_orders,
  public.shopify_products,
  public.shopify_customers,
  public.shopify_sync_log,
  public.shopify_stores_shared_tenants
from public, anon, authenticated;