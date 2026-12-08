ALTER TABLE memberships DROP CONSTRAINT IF EXISTS memberships_role_check;
ALTER TABLE allowed_emails DROP CONSTRAINT IF EXISTS allowed_emails_role_check;

CREATE TABLE IF NOT EXISTS company_roles (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  permissions_json text NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, slug)
);

CREATE INDEX IF NOT EXISTS company_roles_company_idx
  ON company_roles (company_id, active, slug);
