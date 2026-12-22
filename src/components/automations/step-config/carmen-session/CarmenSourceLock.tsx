import { CarmenConnectionSelect } from "./CarmenConnectionSelect";
import { CarmenGroupScope } from "./CarmenGroupScope";
import { CarmenLeadScope } from "./CarmenLeadScope";
import { CarmenPhoneScope } from "./CarmenPhoneScope";
import {
  CarmenOpenGroupsToggle,
  CarmenScopeModeSelect,
} from "./CarmenScopeMode";
import type {
  CarmenFieldProps,
  CarmenGroupRow,
  CarmenWaConnection,
} from "./types";

interface CarmenSourceLockProps extends CarmenFieldProps {
  groups: Array<CarmenGroupRow> | undefined;
  connections: Array<CarmenWaConnection> | undefined;
  groupSearch: string;
  onGroupSearchChange: (search: string) => void;
}

/** Locks the session to one source: groups, phones, leads, private chats, connection. */
export function CarmenSourceLock({
  groups,
  connections,
  groupSearch,
  onGroupSearchChange,
  configuration,
  onConfigChange,
}: CarmenSourceLockProps) {
  const scopeMode = configuration?.carmen_scope_mode || "all";
  const fieldProps = { configuration, onConfigChange };
  return (
    <div className="space-y-3 bg-red-500/10 border-2 border-red-500/40 rounded-lg p-3">
      <div className="flex items-center gap-2 justify-end">
        <p className="text-sm font-bold text-red-500">
          נעילת מקור – מאין הסוכן יגיב
        </p>
        <span className="text-lg">🔒</span>
      </div>
      <p className="text-xs text-muted-foreground text-right">
        הסוכן יגיב אך ורק להודעות מהמקור שנבחר כאן. כל הודעה ממקור אחר תידחף
        אוטומטית.
      </p>
      <CarmenScopeModeSelect
        scopeMode={scopeMode}
        onConfigChange={onConfigChange}
      />
      {!["specific_group", "tenant_leads"].includes(scopeMode) && (
        <CarmenOpenGroupsToggle {...fieldProps} />
      )}
      {scopeMode === "specific_group" && (
        <CarmenGroupScope
          {...fieldProps}
          groups={groups}
          search={groupSearch}
          onSearchChange={onGroupSearchChange}
        />
      )}
      {scopeMode === "specific_phone" && <CarmenPhoneScope {...fieldProps} />}
      {scopeMode === "tenant_leads" && (
        <CarmenLeadScope {...fieldProps} connections={connections} />
      )}
      {scopeMode === "private_only" && (
        <div className="bg-blue-500/10 border border-blue-500/30 rounded p-2">
          <p className="text-xs text-blue-600 text-right">
            ℹ️ הסוכן יגיב רק לשיחות פרטיות (לא מקבוצות)
          </p>
        </div>
      )}
      <CarmenConnectionSelect {...fieldProps} connections={connections} />
      {configuration?.carmen_connection_user_id &&
        !configuration?.carmen_integration_id && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded p-2">
            <p className="text-xs text-yellow-600 text-right">
              ⚠️ יש לבחור חיבור WhatsApp מחדש מהרשימה למעלה (הגדרה קודמת מיושנת)
            </p>
          </div>
        )}
    </div>
  );
}
