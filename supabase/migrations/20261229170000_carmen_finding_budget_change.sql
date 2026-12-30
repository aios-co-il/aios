-- Adds the 'budget_change' finding kind to Carmen's manager round: a budget
-- change on a client's ad account that is unusually large, or that nobody we
-- know made. Only the list of allowed kinds changes: no row, policy, grant,
-- trigger or function is touched, and every stored row already passes.
-- Rollback: delete the 'budget_change' rows, then restore the list without it.
ALTER TABLE public.carmen_findings
  DROP CONSTRAINT IF EXISTS carmen_findings_kind_check;

ALTER TABLE public.carmen_findings
  ADD CONSTRAINT carmen_findings_kind_check CHECK (kind IN (
    'cost_spike', 'roas_drop', 'kpi_exception', 'no_results_spend',
    'platform_alert', 'data_gap', 'reconcile_mismatch',
    'reconcile_missing_day', 'unmapped_spend', 'unanswered_request',
    'client_complaint', 'contact_not_logged', 'no_contact',
    'card_stale_group', 'unlinked_group', 'no_campaigner', 'missing_phone',
    'budget_change'
  ));
