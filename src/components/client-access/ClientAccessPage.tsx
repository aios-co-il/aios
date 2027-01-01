import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { ClientAccessItem } from "./ClientAccessItem";
import { useClientAccessRequests } from "./useClientAccessRequests";
import { useDecideClientAccess } from "./useDecideClientAccess";

/** Open requests to be assigned to an existing client, for the organization's admins to decide. */
export function ClientAccessPage() {
  const { tenantId } = useCurrentTenant();
  const {
    data: requests,
    isLoading,
    isError,
  } = useClientAccessRequests(tenantId);
  const decide = useDecideClientAccess(tenantId);

  return (
    <div dir="rtl" className="mx-auto max-w-2xl space-y-3 px-4 py-4">
      <h1 className="text-lg font-semibold">בקשות שיוך ללקוחות</h1>
      <p className="text-sm text-muted-foreground">
        אנשי צוות שניסו לפתוח לקוח שכבר קיים ואין להם גישה אליו. אישור משייך את
        מי שביקש ללקוח הזה בלבד.
      </p>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">טוען בקשות…</p>
      ) : isError ? (
        <p className="text-sm text-destructive">לא הצלחנו לטעון את הבקשות.</p>
      ) : !requests?.length ? (
        <p className="text-sm text-muted-foreground">
          אין בקשות שמחכות לאישור שלך
        </p>
      ) : (
        <ul className="space-y-2">
          {requests.map((request) => (
            <li key={request.id}>
              <ClientAccessItem
                request={request}
                busy={decide.isPending}
                onDecide={(approve) =>
                  decide.mutate({ requestId: request.id, approve })
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
