/* eslint-disable @typescript-eslint/no-explicit-any -- spies on untyped console and query client calls */
import { createElement, type ComponentType } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { vi } from "vitest";
import { fx, rec, resetLog } from "./seoReportFakeDb.test-fixture";
import { makeScenario, seeded } from "./seoReportScenario.test-fixture";
import { flush, randomStep } from "./seoReportSteps.test-fixture";

/** The page HTML with React and Radix ids normalized. */
function snap() {
  return document.body.innerHTML
    .replace(/(:r[0-9a-z]+:|«r[0-9a-z]+»)/g, "ID")
    .replace(/radix-[^"\s]+/g, "radix");
}

/** A query client that records every invalidation. */
function recordingClient() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const orig = qc.invalidateQueries.bind(qc);
  qc.invalidateQueries = ((f: any) => {
    rec("inval", f?.queryKey);
    return orig(f);
  }) as any;
  return qc;
}

/** Records warnings and real errors, ignoring React's deduped dev warnings. */
function spyConsole() {
  const warn = vi
    .spyOn(console, "warn")
    .mockImplementation((...a: Array<any>) =>
      rec(
        "warn",
        a.map((x) => String(x?.message ?? x)),
      ),
    );
  const err = vi
    .spyOn(console, "error")
    .mockImplementation((...a: Array<any>) => {
      if (!String(a[0]).startsWith("Warning:")) {
        rec("error", String(a[0]).slice(0, 80));
      }
    });
  return () => {
    warn.mockRestore();
    err.mockRestore();
  };
}

/**
 * Renders the dialog on a seeded scenario, takes up to six random steps, and
 * returns the page after each step plus every recorded call.
 */
export async function driveSeoReportDialog(
  Comp: ComponentType<any>,
  seed: number,
) {
  fx.S = makeScenario(seed);
  resetLog();
  const { r } = seeded(fx.S.stepSeed);
  const restoreConsole = spyConsole();
  const user = userEvent.setup();
  const snaps: Array<string> = [];
  render(
    createElement(
      QueryClientProvider,
      { client: recordingClient() },
      createElement(Comp, {
        open: true,
        onOpenChange: (o: boolean) => rec("close", o),
        assignedClientIds: fx.S.assigned,
      }),
    ),
  );
  await flush();
  snaps.push(snap());
  for (let step = 0; step < 6; step++) {
    const dialog = screen.queryByRole("dialog");
    if (!dialog) {
      break;
    }
    await randomStep(user, dialog, r);
    await flush();
    snaps.push(snap());
  }
  cleanup();
  restoreConsole();
  return { snaps, log: fx.log };
}
