-- AIO-608: a supplier invoice could name a supplier of another tenant. The
-- foreign key only checks that the supplier exists, and the policies only
-- checked the invoice's own tenant. Such an invoice was deleted with the
-- other tenant's supplier. The insert and update policies now also require
-- the supplier to belong to the invoice's tenant. Rows already stored are not
-- changed; a row is checked when it is next written.

-- Finance writers add supplier invoices only in the tenant they act in, for a supplier of that tenant.
drop policy if exists supplier_invoices_finance_insert on public.supplier_invoices;
create policy supplier_invoices_finance_insert on public.supplier_invoices
  for insert to authenticated
  with check (
    tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
    and exists (
      select 1
      from public.suppliers s
      where s.id = supplier_invoices.supplier_id
        and s.tenant_id = supplier_invoices.tenant_id
    )
  );

-- Finance writers edit supplier invoices only in the tenant they act in, and cannot move them out of it or to another tenant's supplier.
drop policy if exists supplier_invoices_finance_update on public.supplier_invoices;
create policy supplier_invoices_finance_update on public.supplier_invoices
  for update to authenticated
  using (
    tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
  )
  with check (
    tenant_id = public.get_user_tenant_id((select auth.uid()))
    and public.has_finance_write_permission((select auth.uid()))
    and exists (
      select 1
      from public.suppliers s
      where s.id = supplier_invoices.supplier_id
        and s.tenant_id = supplier_invoices.tenant_id
    )
  );
