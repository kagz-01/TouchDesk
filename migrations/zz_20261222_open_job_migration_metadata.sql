ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS migration_source_ref text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS migration_quote_id text;

CREATE UNIQUE INDEX IF NOT EXISTS jobs_migration_source_ref_unique
  ON jobs (
    company_id,
    lower(regexp_replace(btrim(migration_source_ref), '[[:space:]]+', ' ', 'g'))
  )
  WHERE btrim(migration_source_ref) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS jobs_migration_quote_unique
  ON jobs (company_id, migration_quote_id)
  WHERE migration_quote_id IS NOT NULL;
