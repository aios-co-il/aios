import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { invokeMakeApi, listMakeScenarios } from "./makeApi";
import { MakeListCard } from "./MakeListCard";
import type { MakeScenario } from "./makeTypes";
import type { MakeIntegrationState } from "./useMakeIntegration";

/** A scenario's status badge. */
function ScenarioStatus({ scenario }: { scenario: MakeScenario }) {
  if (scenario.isPaused) {
    return <Badge variant="secondary">מושהה</Badge>;
  }
  if (scenario.isActive) {
    return (
      <Badge variant="default" className="bg-green-500">
        פעיל
      </Badge>
    );
  }
  return <Badge variant="outline">לא פעיל</Badge>;
}

/** The scenarios tab; it loads only while open and can run a scenario. */
export function MakeScenariosTab({
  state,
  active,
}: {
  state: MakeIntegrationState;
  active: boolean;
}) {
  const { credentials } = state;
  const { apiToken, teamId, region } = credentials;
  const {
    data: scenarios,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["make-scenarios", state.tenantId, apiToken, teamId, region],
    queryFn: () => listMakeScenarios(credentials),
    enabled: state.isConnected && active,
  });
  const run = useMutation({
    mutationFn: (scenarioId: string) =>
      invokeMakeApi("run_scenario", credentials, { scenario_id: scenarioId }),
    onSuccess: () => {
      toast({
        title: "ה-Scenario הופעל",
        description: "הפעולה נשלחה ל-Make.com בהצלחה",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "שגיאה בהפעלה",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <MakeListCard
      title="Scenarios"
      description="כל ה-Scenarios בחשבון Make.com שלך"
      emptyText="לא נמצאו Scenarios בחשבון Make.com שלך"
      isLoading={isLoading}
      isEmpty={!scenarios || scenarios.length === 0}
      onRefresh={() => refetch()}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>שם</TableHead>
            <TableHead>סטטוס</TableHead>
            <TableHead>תזמון</TableHead>
            <TableHead>פעולות</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {scenarios?.map((scenario) => (
            <TableRow key={scenario.id}>
              <TableCell className="font-medium">
                <div>
                  <div>{scenario.name}</div>
                  {scenario.description && (
                    <div className="text-xs text-muted-foreground">
                      {scenario.description}
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <ScenarioStatus scenario={scenario} />
              </TableCell>
              <TableCell>
                {scenario.scheduling?.type === "interval"
                  ? `כל ${scenario.scheduling.interval} דקות`
                  : scenario.scheduling?.type || "ידני"}
              </TableCell>
              <TableCell>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => run.mutate(scenario.id)}
                  disabled={run.isPending}
                >
                  {run.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span className="mr-1">הפעל</span>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </MakeListCard>
  );
}
