// Analyzes Facebook campaign performance: today vs 7-day vs 30-day, detects anomalies,
// and returns ad-level spend/leads/CPL for selective enable/disable workflows.
import { handleAnalyze } from "./handler.ts";

Deno.serve(handleAnalyze);
