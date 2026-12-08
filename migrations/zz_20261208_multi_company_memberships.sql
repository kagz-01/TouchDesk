DROP INDEX IF EXISTS companies_singleton;

ALTER TABLE memberships DROP CONSTRAINT IF EXISTS memberships_pkey;
ALTER TABLE memberships ADD PRIMARY KEY (company_id, user_id);

CREATE TABLE IF NOT EXISTS company_membership_selection (
  user_id text PRIMARY KEY,
  company_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
