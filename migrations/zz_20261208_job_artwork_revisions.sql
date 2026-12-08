CREATE TABLE IF NOT EXISTS job_artwork_revisions (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  revision text NOT NULL,
  file_id text NOT NULL DEFAULT '',
  external_url text NOT NULL DEFAULT '',
  decision text NOT NULL DEFAULT 'pending'
    CHECK (decision IN ('pending', 'approved', 'changes_requested', 'rejected')),
  decision_note text NOT NULL DEFAULT '',
  is_current boolean NOT NULL DEFAULT true,
  submitted_by text NOT NULL,
  decided_by text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CHECK ((file_id <> '') <> (external_url <> ''))
);

CREATE UNIQUE INDEX IF NOT EXISTS job_artwork_revisions_label_unique
  ON job_artwork_revisions (company_id, job_id, revision);
CREATE UNIQUE INDEX IF NOT EXISTS job_artwork_revisions_current_unique
  ON job_artwork_revisions (company_id, job_id)
  WHERE is_current;
CREATE INDEX IF NOT EXISTS job_artwork_revisions_job_idx
  ON job_artwork_revisions (company_id, job_id, submitted_at);

ALTER TABLE job_cards
  ADD COLUMN IF NOT EXISTS artwork_revision_id text NOT NULL DEFAULT '';
