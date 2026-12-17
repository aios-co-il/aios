/** Correlation id carried from inbound WhatsApp through agent runs to outbound send. */
export type WhatsAppCorrelation = {
  correlationId: string;
  tenantId: string;
  integrationId?: string | null;
  projectRouteId?: string | null;
  agentLabel?: string | null;
  engine?: string | null;
};

export function newWhatsAppCorrelation(
  partial: Omit<WhatsAppCorrelation, "correlationId"> & {
    correlationId?: string;
  },
): WhatsAppCorrelation {
  return {
    correlationId: partial.correlationId ?? crypto.randomUUID(),
    tenantId: partial.tenantId,
    integrationId: partial.integrationId ?? null,
    projectRouteId: partial.projectRouteId ?? null,
    agentLabel: partial.agentLabel ?? null,
    engine: partial.engine ?? null,
  };
}

export function logWhatsAppCorrelation(
  step: string,
  correlation: WhatsAppCorrelation,
  extra?: Record<string, unknown>,
): void {
  console.log(
    `[whatsapp-channel] ${step}`,
    JSON.stringify({ ...correlation, ...(extra ?? {}) }),
  );
}
