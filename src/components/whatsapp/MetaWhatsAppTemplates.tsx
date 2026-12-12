import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CreateTemplateDialog } from "./templates/CreateTemplateDialog";
import { SendTemplateDialog } from "./templates/SendTemplateDialog";
import { TemplatesHeader } from "./templates/TemplatesHeader";
import { TemplatesTable } from "./templates/TemplatesTable";
import { invokeMetaTemplates } from "./templates/templatesApi";
import type { MetaTemplate } from "./templates/templateTypes";
import { useCreateTemplate } from "./templates/useCreateTemplate";
import { useDeleteTemplate } from "./templates/useDeleteTemplate";
import { useSendTemplate } from "./templates/useSendTemplate";
import { useTemplateForm } from "./templates/useTemplateForm";

type Props = {
  tenantId: string;
  integrationId: string;
  displayPhone?: string;
};

/** A Meta line's message templates: list, create, delete and quick send. */
export function MetaWhatsAppTemplates({
  tenantId,
  integrationId,
  displayPhone,
}: Props) {
  const line = { tenantId, integrationId };
  const queryClient = useQueryClient();
  const queryKey = ["meta-whatsapp-templates", integrationId];
  const [createOpen, setCreateOpen] = useState(false);
  const templatesQuery = useTemplatesList(line, queryKey);
  const formState = useTemplateForm();
  const sendState = useSendTemplate(line);
  const createMutation = useCreateTemplate(line, formState, () => {
    setCreateOpen(false);
    formState.reset();
    queryClient.invalidateQueries({ queryKey });
  });
  const deleteMutation = useDeleteTemplate(line, () =>
    queryClient.invalidateQueries({ queryKey }),
  );

  return (
    <section className="space-y-4 rounded-lg border bg-muted/20 p-4">
      <TemplatesHeader
        refreshing={templatesQuery.isFetching}
        canManage={Boolean(templatesQuery.data?.canManage)}
        onRefresh={() => templatesQuery.refetch()}
        onCreate={() => setCreateOpen(true)}
      />
      <TemplatesTable
        loading={templatesQuery.isLoading}
        failed={templatesQuery.isError}
        error={templatesQuery.error}
        list={templatesQuery.data}
        deleting={deleteMutation.isPending}
        onSend={sendState.setSendTemplate}
        onDelete={(template) => deleteMutation.mutate(template)}
      />
      <CreateTemplateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        state={formState}
        creating={createMutation.isPending}
        onCreate={() => createMutation.mutate()}
      />
      <SendTemplateDialog state={sendState} displayPhone={displayPhone} />
    </section>
  );
}

/** The line's templates and whether the user may create and delete. */
function useTemplatesList(
  { tenantId, integrationId }: { tenantId: string; integrationId: string },
  queryKey: Array<string>,
) {
  return useQuery({
    queryKey,
    queryFn: async () => {
      const data = await invokeMetaTemplates({
        action: "list",
        tenant_id: tenantId,
        integration_id: integrationId,
      });
      return {
        templates: (data?.templates ?? []) as Array<MetaTemplate>,
        canManage: data?.can_manage === true,
        truncated: data?.truncated === true,
      };
    },
  });
}
