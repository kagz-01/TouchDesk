ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS workspace_config_json text NOT NULL DEFAULT '';
