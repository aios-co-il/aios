import type { ReactNode } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface MakeListCardProps {
  title: string;
  description: string;
  emptyText: string;
  isLoading: boolean;
  isEmpty: boolean;
  onRefresh: () => void;
  children: ReactNode;
}

/** A card listing account items with a refresh button, a spinner and an empty state. */
export function MakeListCard(props: MakeListCardProps) {
  const { isLoading } = props;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>{props.title}</CardTitle>
          <CardDescription>{props.description}</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={props.onRefresh}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : props.isEmpty ? (
          <div className="text-center py-8 text-muted-foreground">
            {props.emptyText}
          </div>
        ) : (
          props.children
        )}
      </CardContent>
    </Card>
  );
}
