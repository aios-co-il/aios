import { useEffect } from "react";
import { useBroadcastDomains } from "@/hooks/useBroadcastDomains";

/**
 * The tenant's verified sender domains and the one this step sends from:
 * its chosen domain, else the default (or first) domain, which is saved to
 * the step when it has none.
 */
export function useSenderDomain(
  senderDomainId: string | undefined,
  onConfigChange: (key: string, value: string) => void,
) {
  const { list: domainsQuery } = useBroadcastDomains();
  const domains = domainsQuery.data || [];
  const defaultDomain = domains.find((d) => d.is_default) || domains[0];

  useEffect(() => {
    if (domains.length === 0) {
      return;
    }
    if (senderDomainId) {
      return;
    }
    const preferred = defaultDomain?.id;
    if (preferred) {
      onConfigChange("sender_domain_id", preferred);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domains.length, defaultDomain?.id]);

  const selectedDomain =
    domains.find((d) => d.id === senderDomainId) || defaultDomain;

  return { isLoading: domainsQuery.isLoading, domains, selectedDomain };
}
