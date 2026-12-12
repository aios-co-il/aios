// Finds a row of the tenant by a name the automation data carries (a
// campaigner, sales person, client or lead), as the create-task step does.

/** The id of the tenant's first `table` row whose `nameColumn` contains `name`. */
export async function idByName(
  supabase: any,
  table: string,
  nameColumn: string,
  tenantId: string,
  name: string,
): Promise<string | null> {
  const { data: row } = await supabase
    .from(table)
    .select(`id, ${nameColumn}`)
    .eq("tenant_id", tenantId)
    .ilike(nameColumn, `%${name}%`)
    .limit(1)
    .maybeSingle();
  return row ? row.id : null;
}
