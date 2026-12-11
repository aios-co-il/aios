import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ActiveBadge } from "./ActiveBadge";
import { ProviderActions, type ProviderActionsProps } from "./ProviderActions";

/** One chat provider: badge, colour bar, status, features and actions. */
export function ProviderCard(props: ProviderActionsProps) {
  const { provider } = props;
  const Icon = provider.icon;

  return (
    <Card className="relative overflow-hidden">
      {provider.badge && (
        <div className="absolute top-4 left-4 z-10">
          <Badge variant="secondary" className="bg-primary/10 text-primary">
            {provider.badge}
          </Badge>
        </div>
      )}
      <div
        className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${provider.color}`}
      />
      <CardHeader>
        <div className="flex items-start justify-between mb-4">
          <div
            className={`p-3 rounded-lg bg-gradient-to-br ${provider.color} shadow-lg`}
          >
            <Icon className="h-6 w-6 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <ActiveBadge
              isActive={provider.isActive}
              inactiveClassName="bg-gray-500/10"
            />
          </div>
        </div>
        <CardTitle className="text-2xl">{provider.name}</CardTitle>
        <CardDescription className="text-base leading-relaxed">
          {provider.description}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold mb-2 text-sm">תכונות עיקריות:</h4>
            <ul className="space-y-2">
              {provider.features.map((feature, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2 text-sm text-muted-foreground"
                >
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
          <ProviderActions {...props} />
        </div>
      </CardContent>
    </Card>
  );
}
