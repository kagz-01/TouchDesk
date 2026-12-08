CREATE TABLE IF NOT EXISTS company_databases (
  company_id text PRIMARY KEY,
  database_slug text NOT NULL UNIQUE,
  database_secret_ref text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'provisioning'
    CHECK (status IN ('provisioning', 'active', 'suspended', 'archived')),
  provisioned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS company_databases_status_idx
  ON company_databases (status, database_slug);
