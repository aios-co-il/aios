// Shared post-recording pipeline: transcribe → match client → summary → brief.
export type {
  RecordingRow,
  RunRecordingPipelineOpts,
} from "./recording-pipeline/types.ts";
export { runRecordingPipeline } from "./recording-pipeline/run.ts";
