ALTER TABLE job_cards
  ADD COLUMN IF NOT EXISTS prepared_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_by_name text NOT NULL DEFAULT '';

ALTER TABLE delivery_notes
  ADD COLUMN IF NOT EXISTS prepared_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_by_name text NOT NULL DEFAULT '';

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS prepared_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS approved_by_name text NOT NULL DEFAULT '';
