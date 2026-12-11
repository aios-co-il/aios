import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listMakeConnections } from "./makeApi";
import { MakeListCard } from "./MakeListCard";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** The connections tab; it loads only while open. */
export function MakeConnectionsTab({
  state,
  active,
}: {
  state: MakeIntegrationState;
  active: boolean;
}) {
  const { apiToken, teamId, region } = state.credentials;
  const {
    data: connections,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["make-connections", state.tenantId, apiToken, teamId, region],
    queryFn: () => listMakeConnections(state.credentials),
    enabled: state.isConnected && active,
  });

  return (
    <MakeListCard
      title="חיבורים זמינים"
      description="כל החיבורים שהוגדרו בחשבון Make.com שלך"
      emptyText="לא נמצאו חיבורים בחשבון Make.com שלך"
      isLoading={isLoading}
      isEmpty={!connections || connections.length === 0}
      onRefresh={() => refetch()}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>שם</TableHead>
            <TableHead>סוג</TableHead>
            <TableHead>סטטוס</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {connections?.map((connection) => (
            <TableRow key={connection.id}>
              <TableCell className="font-medium">
                {connection.name ||
                  connection.accountName ||
                  `Connection ${connection.id}`}
              </TableCell>
              <TableCell>
                {connection.typeName ||
                  connection.type ||
                  connection.accountType ||
                  "Unknown"}
              </TableCell>
              <TableCell>
                {connection.invalid ? (
                  <Badge variant="destructive">לא תקין</Badge>
                ) : (
                  <Badge variant="default" className="bg-green-500">
                    תקין
                  </Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </MakeListCard>
  );
}
