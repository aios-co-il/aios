-- No-op. This migration moved to 20261209100000_carmen_shared_memory.sql so it runs after
-- develop's newer migrations. The file is kept, with the same version, so environments that
-- already recorded this version (this PR's preview branch) keep a matching migration history.
SELECT 1;
