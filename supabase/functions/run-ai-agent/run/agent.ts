import { initializeRun } from "./initialize-run.ts";
import { loadRunAgent } from "./load-run-agent.ts";
import { resolveRunCaller } from "./resolve-run-caller.ts";
import { openRunMemory } from "./open-run-memory.ts";
import { answerPhoneTurn } from "../phone-turn/turn.ts";
import { routeRunToProject } from "./route-run-to-project.ts";
import { loadRunConversation } from "./load-run-conversation.ts";
import { captureRunInstruction } from "./capture-run-instruction.ts";
import { loadRunTenantData } from "./load-run-tenant-data.ts";
import { loadRunMemory } from "./load-run-memory.ts";
import { buildRunTenantContext } from "./build-run-tenant-context.ts";
import { buildRunBasePrompt } from "./build-run-base-prompt.ts";
import { appendRunSkins } from "./append-run-skins.ts";
import { appendRunPolicies } from "./append-run-policies.ts";
import { scopeRunTools } from "./scope-run-tools.ts";
import { routeRunTools } from "./route-run-tools.ts";
import { offerRunProjectTool } from "./offer-run-project-tool.ts";
import { appendRunSharedMemory } from "./append-run-shared-memory.ts";
import { appendRunAgentKnowledge } from "./append-run-agent-knowledge.ts";
import { prepareRunToolApi } from "./prepare-run-tool-api.ts";
import { loadRunMcpTools } from "./load-run-mcp-tools.ts";
import { configureRunModel } from "./configure-run-model.ts";
import { matchRunSkills } from "./match-run-skills.ts";
import { appendRunStandingRules } from "./append-run-standing-rules.ts";
import { answerRunDevTaskOffer } from "./answer-run-dev-task-offer.ts";
import { pickRunApproval } from "./pick-run-approval.ts";
import { executeRunApproval } from "./execute-run-approval.ts";
import { joinRunMeeting } from "./join-run-meeting.ts";
import { answerRunCachedPulse } from "./answer-run-cached-pulse.ts";
import { prepareRunMessages } from "./prepare-run-messages.ts";
import { runModelLoop } from "./run-model-loop.ts";
import { persistRunCompletion } from "./persist-run-completion.ts";
import { runBesideFastLane } from "./beside-fast-lane.ts";
import type { RunState } from "./state.ts";

type RunStage = (run: RunState) => Promise<Response | string | void>;

// Up to the conversation: the turn's identity, and the fast lane's start.
const OPENING_STAGES: Array<RunStage> = [
  initializeRun,
  loadRunAgent,
  resolveRunCaller,
  openRunMemory,
  answerPhoneTurn,
  routeRunToProject,
  loadRunConversation,
];

// Reads and prompt building only: they run while the fast lane thinks (beside-fast-lane.ts) and
// are dropped when it answers. Stages that write or answer on their own wait for its result.
const SETUP_STAGES: Array<RunStage> = [
  captureRunInstruction,
  loadRunTenantData,
  loadRunMemory,
  buildRunTenantContext,
  buildRunBasePrompt,
  appendRunSkins,
  appendRunPolicies,
  scopeRunTools,
  routeRunTools,
  offerRunProjectTool,
  appendRunSharedMemory,
  appendRunAgentKnowledge,
  prepareRunToolApi,
  loadRunMcpTools,
  configureRunModel,
];

const CLOSING_STAGES: Array<RunStage> = [
  matchRunSkills,
  appendRunStandingRules,
  answerRunDevTaskOffer,
  pickRunApproval,
  executeRunApproval,
  joinRunMeeting,
  answerRunCachedPulse,
  prepareRunMessages,
  runModelLoop,
  persistRunCompletion,
];

/** Executes named run stages in their original order, preserving early returns. */
export async function runAgent(run: RunState): Promise<Response | string> {
  const timer = { started: performance.now(), timings: [] as Array<string> };
  const response =
    (await runStages(run, OPENING_STAGES, timer)) ??
    (await runBesideFastLane(run.fastLaneReply, () =>
      runStages(run, SETUP_STAGES, timer),
    )) ??
    (await runStages(run, CLOSING_STAGES, timer));

  if (response === undefined) {
    throw new Error("Run stages completed without a response");
  }

  return response;
}

type StageTimer = { started: number; timings: Array<string> };

/** Runs stages in order and returns the first response one of them gives. */
async function runStages(
  run: RunState,
  stages: Array<RunStage>,
  timer: StageTimer,
): Promise<Response | string | undefined> {
  for (const stage of stages) {
    if (stage === runModelLoop) {
      logSetupTimings(timer);
    }
    const stageStarted = performance.now();
    const response = await stage(run);
    timer.timings.push(
      `${stage.name}=${Math.round(performance.now() - stageStarted)}`,
    );

    if (response !== undefined) {
      return response;
    }
  }

  return undefined;
}

/** One line with how long the turn took to reach the model, and each slow stage's share. */
function logSetupTimings({ started, timings }: StageTimer): void {
  const slow = timings.filter((entry) => Number(entry.split("=")[1]) >= 100);
  console.log(
    `[AGENT] setup ${Math.round(performance.now() - started)}ms: ${slow.join(" ") || "-"}`,
  );
}
