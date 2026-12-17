export function mapShopifyProductRow(
  tenant_id: string,
  storeId: string,
  product: Record<string, unknown>,
) {
  return {
    tenant_id,
    store_id: storeId,
    shopify_product_id: Number(product.id),
    name: product.title ? String(product.title) : null,
    slug: product.handle ? String(product.handle) : null,
    status: product.status ? String(product.status) : null,
    type: product.product_type ? String(product.product_type) : null,
    sku:
      Array.isArray(product.variants) && product.variants[0]?.sku
        ? String((product.variants as Array<{ sku?: string }>)[0].sku)
        : null,
    price: product.variants?.[0]?.price
      ? parseFloat(
          String((product.variants as Array<{ price?: string }>)[0].price),
        )
      : null,
    regular_price: null,
    sale_price: null,
    stock_quantity: product.variants?.[0]?.inventory_quantity ?? null,
    stock_status:
      product.variants?.[0]?.inventory_quantity != null ? "instock" : null,
    total_sales: 0,
    categories: product.tags
      ? String(product.tags).split(", ").filter(Boolean)
      : [],
    images: product.images || [],
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export function mapShopifyCustomerRow(
  tenant_id: string,
  storeId: string,
  customer: Record<string, unknown>,
) {
  return {
    tenant_id,
    store_id: storeId,
    shopify_customer_id: Number(customer.id),
    email: customer.email ? String(customer.email) : null,
    first_name: customer.first_name ? String(customer.first_name) : null,
    last_name: customer.last_name ? String(customer.last_name) : null,
    username: customer.email ? String(customer.email) : null,
    role: "customer",
    orders_count: Number(customer.orders_count || 0),
    total_spent: parseFloat(String(customer.total_spent || 0)) || 0,
    avatar_url: null,
    billing: customer.default_address || {},
    shipping: customer.default_address || {},
    synced_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
