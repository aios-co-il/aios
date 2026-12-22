import { Building2, Loader2, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreateOrgForClientDialog } from "@/components/clients/CreateOrgForClientDialog";
import { ClientChildTenantLink } from "@/components/clients/ClientChildTenantLink";
import { useCanCreateOrgForClient } from "@/components/clients/useCanCreateOrgForClient";
import { useCreateOrgQuickCreate } from "@/components/clients/useCreateOrgQuickCreate";

type ClientRef = {
  id: string;
  name: string;
  tenant_id: string | null;
};

type Props = {
  client: ClientRef;
  createOrgOpen: boolean;
  onCreateOrgOpenChange: (open: boolean) => void;
  linkedChildTenant: { id: string; slug: string } | null;
  onChildTenantLinked: () => void;
};

export function ClientOrgProvisionToolbar(props: Props) {
  const canCreate = useCanCreateOrgForClient();
  const quickCreate = useCreateOrgQuickCreate({
    client: props.client,
    onCreated: () => props.onChildTenantLinked(),
  });

  if (!canCreate) {
    return null;
  }

  return (
    <>
      {props.linkedChildTenant && (
        <ClientChildTenantLink slug={props.linkedChildTenant.slug} />
      )}
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        disabled={quickCreate.isPending}
        onClick={() => quickCreate.mutate()}
        title="צור ארגון ללקוח (מהיר)"
      >
        {quickCreate.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Building2 className="h-4 w-4" />
        )}
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => props.onCreateOrgOpenChange(true)}
        title="צור ארגון — הגדרות מתקדמות"
      >
        <Settings2 className="h-4 w-4" />
      </Button>
      <CreateOrgForClientDialog
        inline
        open={props.createOrgOpen}
        onOpenChange={props.onCreateOrgOpenChange}
        client={{
          id: props.client.id,
          name: props.client.name,
          tenant_id: props.client.tenant_id ?? undefined,
        }}
        onCreated={() => props.onChildTenantLinked()}
      />
    </>
  );
}
