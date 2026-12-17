export function mergeOrdersByShopifyId(orders: Array<Record<string, unknown>>) {
  const map = new Map<number, Record<string, unknown>>();
  for (const order of orders) {
    map.set(Number(order.id), order);
  }
  return Array.from(map.values());
}
