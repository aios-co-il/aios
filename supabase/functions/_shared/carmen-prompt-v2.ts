/**
 * Carmen V2 System Prompt Builder
 * ================================
 * New modular prompt builder for Carmen that enhances her reasoning capabilities.
 *
 * DESIGN PRINCIPLES:
 * - The sections live in carmen/prompt-v2/ (one file per topic); this file re-exports the builders
 * - Activated per-agent via metadata.prompt_version = 'v2' in ai_agents table
 * - Falls back silently to v1 if not activated
 * - All existing behavior preserved; new capabilities are additive
 *
 * ACTIVATION:
 *   UPDATE ai_agents SET metadata = jsonb_set(
 *     COALESCE(metadata, '{}'), '{prompt_version}', '"v2"'
 *   ) WHERE name ILIKE '%carmen%' AND tenant_id = '<your-tenant-id>';
 *
 * ROLLBACK:
 *   UPDATE ai_agents SET metadata = metadata - 'prompt_version'
 *   WHERE name ILIKE '%carmen%';
 */

export {
  carmenIntroduction,
  carmenHelpsAnyone,
  buildV1Identity,
  buildIdentity,
} from "./carmen/prompt-v2/identity.ts";
export { buildWritingStyle } from "./carmen/prompt-v2/writing-style.ts";
export {
  buildCarmenV2SystemPrompt,
  shouldUseV2Prompt,
} from "./carmen/prompt-v2/system-prompt.ts";
