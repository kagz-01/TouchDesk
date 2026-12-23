CREATE TABLE IF NOT EXISTS operational_forms (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  kind text NOT NULL,
  number text NOT NULL DEFAULT '',
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  priority text NOT NULL DEFAULT 'normal',
  department text NOT NULL DEFAULT '',
  requester_name text NOT NULL DEFAULT '',
  requested_for text NOT NULL DEFAULT '',
  due_date text NOT NULL DEFAULT '',
  supplier_id text,
  job_id text,
  quote_id text,
  invoice_id text,
  payload_json text NOT NULL DEFAULT '{}',
  prepared_by text NOT NULL DEFAULT '',
  submitted_by text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  approved_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  rejected_reason text NOT NULL DEFAULT '',
  cancelled_reason text NOT NULL DEFAULT '',
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS operational_forms_company_kind_idx
  ON operational_forms (company_id, kind);
CREATE INDEX IF NOT EXISTS operational_forms_company_status_idx
  ON operational_forms (company_id, status);
