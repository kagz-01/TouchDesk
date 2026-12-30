CREATE TABLE IF NOT EXISTS custom_form_templates (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  description text NOT NULL DEFAULT '',
  fields_json text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT false,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS custom_form_templates_company_name_idx
  ON custom_form_templates (company_id, lower(name))
  WHERE active = true;
CREATE INDEX IF NOT EXISTS custom_form_templates_company_active_idx
  ON custom_form_templates (company_id, active, category, name);

CREATE TABLE IF NOT EXISTS custom_form_submissions (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  template_id text NOT NULL,
  template_name text NOT NULL,
  template_snapshot_json text NOT NULL,
  number text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'cancelled')),
  values_json text NOT NULL DEFAULT '{}',
  created_by text NOT NULL,
  submitted_by text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  approved_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  rejected_reason text NOT NULL DEFAULT '',
  cancelled_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, number)
);

CREATE INDEX IF NOT EXISTS custom_form_submissions_company_status_idx
  ON custom_form_submissions (company_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS custom_form_submissions_company_template_idx
  ON custom_form_submissions (company_id, template_id, created_at DESC);
