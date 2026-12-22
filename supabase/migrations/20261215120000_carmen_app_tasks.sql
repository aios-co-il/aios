-- No-op. This migration moved to 20261216210000_carmen_app_tasks.sql so it runs after
-- develop's newer migrations. The file is kept, with the same version, so environments that
-- already recorded this version (this PR's preview branch) keep a matching migration history.
SELECT 1;
