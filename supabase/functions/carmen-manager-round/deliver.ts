/**
 * What one tenant's round sends, when the tenant sends at all: the morning
 * brief, then the due messages, then the approval bundle. A dry run only
 * previews the brief and the bundle.
 */
import { sendsAnything } from "../_shared/manager-round/modes.ts";
import { sendApprovalBundleIfDue } from "./approval-bundle/send.ts";
import { type BriefRun, briefed, sendBriefIfDue } from "./brief/send.ts";
import type { RoundDeps } from "./deps.ts";
import { dispatchDue } from "./dispatch/dispatch.ts";
import type { TenantReport } from "./tenant-run.ts";

export async function deliver(
  deps: RoundDeps,
  run: BriefRun,
): Promise<Pick<TenantReport, "brief" | "dispatch" | "bundle">> {
  if (!sendsAnything(run.settings)) {
    return { brief: null, dispatch: null, bundle: null };
  }
  const brief = await sendBriefIfDue(deps, run);
  const dispatch = run.dryRun
    ? null
    : await dispatchDue(deps, {
        ...run,
        skip: briefed(brief),
        briefKeys: async () =>
          new Set((await run.recipients()).map((recipient) => recipient.key)),
      });
  const bundle = await sendApprovalBundleIfDue(deps, run);
  return { brief, dispatch, bundle };
}
