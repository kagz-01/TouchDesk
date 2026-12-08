CREATE TABLE IF NOT EXISTS job_quality_checks (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  check_point text NOT NULL,
  outcome text NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'pass', 'fail', 'exception')),
  notes text NOT NULL DEFAULT '',
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS job_quality_checks_company_job_idx
  ON job_quality_checks (company_id, job_id, recorded_at);
