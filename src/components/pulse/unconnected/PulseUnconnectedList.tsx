import { CheckCircle2, ListTodo } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { UNCONNECTED_KIND_LABELS } from "./unconnectedTables";
import {
  clientCampaigner,
  type usePulseUnconnected,
  type UnconnectedClientMeta,
} from "./usePulseUnconnected";

type PulseUnconnectedListProps = {
  unconnected: ReturnType<typeof usePulseUnconnected>;
  clients: Array<UnconnectedClientMeta>;
  onOpenClient: (clientId: string) => void;
};

/**
 * "לא מחוברות": clients the pulse cannot read (switched-off table, Analytics/
 * SEO only, no table, stale sync), each with "mark as fine" and "task for the
 * campaigner". These no longer go out on instant WhatsApp.
 */
export function PulseUnconnectedList(props: PulseUnconnectedListProps) {
  return (
    <TabsContent value="unconnected" className="space-y-3 mt-0">
      <p className="text-sm text-muted-foreground">
        לקוחות שבדיקת הדופק לא קוראת את הקמפיינים שלהם. הם לא נשלחים בוואטסאפ
        המיידי, רק כאן ובדופק היומי.
      </p>
      <UnconnectedCards {...props} />
    </TabsContent>
  );
}

/** One card per client, or a line saying every client is connected. */
function UnconnectedCards({
  unconnected,
  clients,
  onOpenClient,
}: PulseUnconnectedListProps) {
  const metaById = new Map(clients.map((client) => [client.id, client]));
  const visible = unconnected.clients.flatMap((client) => {
    const meta = metaById.get(client.clientId);
    return meta ? [{ client, meta }] : [];
  });

  if (unconnected.loading) {
    return null;
  }
  if (visible.length === 0) {
    return (
      <div className="rounded-md border p-8 text-center text-sm text-muted-foreground">
        כל הלקוחות בסינון שנבחר מחוברים, או סומנו כתקינים
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {visible.map(({ client, meta }) => {
        const campaigner = clientCampaigner(meta);
        const canTask = !!campaigner && !!meta.agency_id;
        return (
          <Card key={`${client.clientId}:${client.kind}`}>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0 space-y-1">
                <button
                  type="button"
                  className="font-medium text-primary hover:underline text-right"
                  onClick={() => onOpenClient(client.clientId)}
                >
                  {meta.name}
                </button>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Badge
                    variant="outline"
                    className="bg-amber-100 text-amber-900 border-amber-300"
                  >
                    {UNCONNECTED_KIND_LABELS[client.kind]}
                  </Badge>
                  <span>
                    {campaigner
                      ? (campaigner.campaigners?.full_name ?? "—")
                      : "אין קמפיינר משויך"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  disabled={unconnected.acknowledge.isPending}
                  onClick={() => unconnected.acknowledge.mutate(client)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  סמן כתקין
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5"
                  disabled={!canTask || unconnected.createTask.isPending}
                  title={canTask ? undefined : "ללקוח אין קמפיינר או סוכנות"}
                  onClick={() =>
                    unconnected.createTask.mutate({ client, meta })
                  }
                >
                  <ListTodo className="h-3.5 w-3.5" />
                  הפוך למשימה לקמפיינר
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
