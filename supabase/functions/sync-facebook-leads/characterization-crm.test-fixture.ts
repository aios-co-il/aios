// The CRM side of a characterization scenario: rows the dedupe checks find,
// the insert's answer, and the form flows whose lead actions run.
import {
  CHARACTERIZATION_PIPELINE_STAGES_KEY,
  characterizationPipelineStageRows,
} from "../_shared/testing/lead-pipeline-stage-rows.ts";
import type { Rand } from "./characterization-world.test-fixture.ts";

/** Dedupe, insert and flow rows the sync reads and writes. */
export function crmRows(r: Rand): Record<string, unknown> {
  const d: Record<string, unknown> = {
    [CHARACTERIZATION_PIPELINE_STAGES_KEY]: characterizationPipelineStageRows(),
  };
  if (r.chance(0.2)) {
    d["GET leads:id|notes,tenant_id"] = [{ id: "dup-lg" }];
  }
  if (r.chance(0.3)) {
    d["GET leads:id,phone|phone,tenant_id"] = r.pick([
      [{ id: "p1", phone: "0501234567" }],
      [
        { id: "p2", phone: "972507654321" },
        { id: "p3", phone: null },
      ],
      [{ id: "p4", phone: "123" }],
    ]);
  }
  if (r.chance(0.15)) {
    d["GET leads:id|email,tenant_id"] = [{ id: "dup-mail" }];
  }
  d["POST leads"] = { id: r.pick(["lead-1", "lead-2"]) };
  if (r.chance(0.5)) {
    d[
      "GET automation_flow_steps:id,automation_id|configuration->>facebook_form_id,step_type,tenant_id"
    ] = [{ id: "trig-1", automation_id: "auto-1" }];
    d["GET automations:id|active,id,tenant_id"] = r.chance(0.8)
      ? [{ id: "auto-1" }]
      : [];
    d[
      "GET automation_flow_steps:id,automation_id,step_type,action_type,parent_step_id,configuration|automation_id,tenant_id"
    ] = [
      {
        id: "trig-1",
        automation_id: "auto-1",
        step_type: "trigger",
        action_type: null,
        parent_step_id: null,
        configuration: {},
      },
      {
        id: "s-1",
        automation_id: "auto-1",
        step_type: "action",
        action_type: r.pick(["add_lead_tag", "assign_agency"]),
        parent_step_id: "trig-1",
        configuration: r.pick([
          { tag_ids: ["t1"] },
          { agency_id: "ag-2" },
          null,
        ]),
      },
    ];
    d["GET chat_tags:id|id,tenant_id"] = r.chance(0.7) ? [{ id: "t1" }] : [];
  }
  return d;
}
