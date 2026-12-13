import { FlowNotice } from "./FlowStatus";

interface FlowLoadProblemProps {
  heightClass: string;
  className?: string;
  backLabel: string;
  onBack: () => void;
  /** Set when loading failed; absent when the automation was not found. */
  message?: string;
}

/** What the editor shows when the flow failed to load or does not exist. */
export function FlowLoadProblem({ message, ...box }: FlowLoadProblemProps) {
  if (message === undefined) {
    return (
      <FlowNotice {...box}>
        <p className="text-muted-foreground">
          האוטומציה לא נמצאה או שאין לך גישה אליה.
        </p>
      </FlowNotice>
    );
  }
  return (
    <FlowNotice {...box}>
      <p className="text-muted-foreground">לא הצלחנו לפתוח את עורך הפלוו.</p>
      <p className="text-xs text-muted-foreground font-mono max-w-lg break-all">
        {message}
      </p>
    </FlowNotice>
  );
}
