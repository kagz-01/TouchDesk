ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS job_stage_config_json text NOT NULL DEFAULT '[]';
