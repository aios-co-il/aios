import type { ReactNode } from "react";

/** One numbered setup step. */
export interface Step {
  title: string;
  body: ReactNode;
}

/** Numbered setup steps; circleClassName styles the number's circle. */
export function StepList({
  steps,
  circleClassName,
}: {
  steps: Array<Step>;
  circleClassName: string;
}) {
  return (
    <>
      {steps.map((step, index) => (
        <div key={step.title} className="flex items-start gap-3">
          <div className={circleClassName}>{index + 1}</div>
          <div>
            <p className="font-medium">{step.title}</p>
            {step.body}
          </div>
        </div>
      ))}
    </>
  );
}
