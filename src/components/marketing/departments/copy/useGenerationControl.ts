import {
  type CopyAgentRequest,
  invokeAbortable,
  readAgentOutput,
} from "./copyAgent";
import { errorMessage, isAbortError } from "./copyErrors";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

export type StopKind = "timeout" | "cancel" | "switch";

export interface GenerationRun {
  controller: AbortController;
  timeoutId: number;
}

/** Toasts for a stopped or failed generation. */
export interface StopMessages {
  cancelled: string;
  timedOut: string;
  failed: string;
}

/** Busy state, abort, timeout and stop reason of one kind of Carmen generation. */
export function useGenerationControl<T>(idle: T, timeoutMs: number) {
  const [busy, setBusy] = useState<T>(idle);
  const abortRef = useRef<AbortController | null>(null);
  const kindRef = useRef<StopKind | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const stop = useCallback(
    (kind: StopKind) => {
      kindRef.current = kind;
      if (timeoutRef.current != null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      abortRef.current?.abort();
      if (kind !== "timeout") {
        setBusy(idle);
      }
    },
    [idle],
  );

  /** Marks the generation busy and arms its timeout. */
  function start(value: T): GenerationRun {
    const controller = new AbortController();
    abortRef.current = controller;
    kindRef.current = null;
    setBusy(value);
    const timeoutId = window.setTimeout(() => {
      stop("timeout");
    }, timeoutMs);
    timeoutRef.current = timeoutId;
    return { controller, timeoutId };
  }

  /** Clears the run's timeout if it is still the armed one. */
  function clearTimer(run: GenerationRun) {
    if (timeoutRef.current === run.timeoutId) {
      window.clearTimeout(run.timeoutId);
      timeoutRef.current = null;
    }
  }

  /** Calls Carmen for the run and returns her text, throwing when the run was stopped. */
  async function invoke(
    run: GenerationRun,
    body: CopyAgentRequest,
    fallback: string,
  ): Promise<string> {
    const { data, error } = await invokeAbortable(
      body,
      run.controller,
      () => kindRef.current === "timeout",
    );
    clearTimer(run);
    if (run.controller.signal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    return readAgentOutput(data, error, fallback);
  }

  /** Toasts why the run ended without a result; silent when the project switched. */
  function report(error: unknown, messages: StopMessages) {
    const kind = kindRef.current;
    if (kind === "switch") {
      return;
    }
    if (kind === "cancel") {
      toast.message(messages.cancelled);
      return;
    }
    if (kind === "timeout" || isAbortError(error)) {
      toast.error(messages.timedOut);
      return;
    }
    toast.error(errorMessage(error, messages.failed));
  }

  /** Clears the run's timeout and controller and leaves the busy state. */
  function finish(run: GenerationRun) {
    clearTimer(run);
    if (abortRef.current === run.controller) {
      abortRef.current = null;
    }
    setBusy(idle);
  }

  return { busy, stop, start, invoke, report, finish };
}

export type GenerationControl<T> = ReturnType<typeof useGenerationControl<T>>;
