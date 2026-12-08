ALTER TABLE job_cards
  ADD COLUMN IF NOT EXISTS site_measurements text NOT NULL DEFAULT '';
