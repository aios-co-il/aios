import { useAiModels, useConnectedAiModels } from "@/hooks/useAiModels";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Brain } from "lucide-react";
import { useTenantPath } from "@/hooks/useTenantPath";
import { useNavigate } from "react-router-dom";
import {
  FAMILY_LABEL,
  groupByFamily,
  isProviderConnected,
  resolveBrainValue,
} from "./brain-selector/brainModels";
import { ModelItem } from "./brain-selector/ModelItem";
import {
  NoProviders,
  ProviderNotConnected,
} from "./brain-selector/BrainWarnings";

interface BrainSelectorProps {
  value: string | null;
  onChange: (engineAlias: string) => void;
  disabled?: boolean;
  /** When true — shows all catalog models (not just connected ones). Default: false */
  showAll?: boolean;
  /** When provided, "connect API key" actions call this instead of navigating to /llm-settings (e.g. when embedded in Carmen's screen). */
  onManageKeys?: () => void;
}

export function BrainSelector({
  value,
  onChange,
  disabled,
  showAll = false,
  onManageKeys,
}: BrainSelectorProps) {
  const { buildPath } = useTenantPath();
  const navigate = useNavigate();
  function manageKeys() {
    if (onManageKeys) {
      onManageKeys();
    } else {
      navigate(buildPath("/llm-settings"));
    }
  }

  const {
    data: connectedModels = [],
    isLoading: connLoading,
    connected,
  } = useConnectedAiModels();
  const { data: allModels = [], isLoading: allLoading } = useAiModels();
  const isLoading = connLoading || allLoading;

  const displayModels = showAll ? allModels : connectedModels;
  const noProviders = !isLoading && connectedModels.length === 0;
  const byFamily = groupByFamily(displayModels);
  const { current, selectedValue } = resolveBrainValue(value, allModels);
  const currentProviderConnected = isProviderConnected(current, connected);

  return (
    <div className="space-y-1.5" dir="rtl">
      <div className="flex items-center gap-2 rounded-lg border bg-card p-2">
        <Brain className="h-4 w-4 text-primary shrink-0" />
        <span className="text-xs text-muted-foreground shrink-0">מוח:</span>
        <Select
          value={selectedValue}
          onValueChange={onChange}
          disabled={disabled || isLoading || (noProviders && !showAll)}
        >
          <SelectTrigger className="h-8 border-0 focus:ring-0 focus:ring-offset-0 shadow-none flex-1">
            <SelectValue
              placeholder={
                isLoading
                  ? "טוען מודלים..."
                  : noProviders && !showAll
                    ? "אין ספק מחובר"
                    : "בחר מוח"
              }
            />
          </SelectTrigger>
          <SelectContent className="max-h-[400px]">
            {Object.entries(byFamily).map(([family, list]) => (
              <SelectGroup key={family}>
                <SelectLabel className="text-xs">
                  {FAMILY_LABEL[family] ?? family}
                </SelectLabel>
                {list.map((m) => (
                  <SelectItem key={m.id} value={m.alias || m.id}>
                    <ModelItem m={m} />
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
            {!isLoading && displayModels.length === 0 && (
              <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                אין מודלים זמינים
              </div>
            )}
          </SelectContent>
        </Select>
      </div>

      {!isLoading && !currentProviderConnected && current && (
        <ProviderNotConnected
          family={current.family}
          onManageKeys={manageKeys}
        />
      )}
      {!isLoading && noProviders && !showAll && (
        <NoProviders onManageKeys={manageKeys} />
      )}
    </div>
  );
}
