import type { ContactOption, EntityType } from "./contactPickerTypes";

interface ContactOptionListProps {
  entity: EntityType;
  isLoading: boolean;
  options: Array<ContactOption>;
  onPick: (option: ContactOption) => void;
}

/** The scrolling list of matching contacts, or a loading or empty note. */
export function ContactOptionList({
  entity,
  isLoading,
  options,
  onPick,
}: ContactOptionListProps) {
  return (
    <div className="max-h-56 overflow-y-auto space-y-1">
      {isLoading ? (
        <p className="text-xs text-muted-foreground text-center py-4">
          טוען...
        </p>
      ) : options.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-4">
          {entity === "lead" ? "לא נמצאו לידים" : "לא נמצאו לקוחות"}
        </p>
      ) : (
        options.map((option) => (
          <button
            key={option.key}
            type="button"
            className="w-full text-right rounded-md border border-transparent hover:border-border hover:bg-muted/50 px-2 py-2 transition-colors"
            onClick={() => onPick(option)}
          >
            <p className="text-sm font-medium truncate">{option.name}</p>
            <p className="text-xs text-muted-foreground truncate" dir="ltr">
              {option.email}
            </p>
            {option.sourceLabel && (
              <p className="text-[10px] text-primary/80 truncate">
                {option.sourceLabel}
              </p>
            )}
          </button>
        ))
      )}
    </div>
  );
}
