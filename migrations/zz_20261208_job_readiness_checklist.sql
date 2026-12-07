CREATE TABLE IF NOT EXISTS job_readiness_items (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  label text NOT NULL,
  applicability text NOT NULL DEFAULT 'undecided'
    CHECK (applicability IN ('undecided', 'required', 'not_required')),
  progress text NOT NULL DEFAULT 'pending'
    CHECK (progress IN ('pending', 'received')),
  notes text NOT NULL DEFAULT '',
  created_by text NOT NULL,
  applicability_updated_by text NOT NULL DEFAULT '',
  progress_updated_by text NOT NULL DEFAULT '',
  applicability_updated_at timestamptz NOT NULL DEFAULT now(),
  progress_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archived_by text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS job_readiness_items_company_job_idx
  ON job_readiness_items (company_id, job_id, created_at);
