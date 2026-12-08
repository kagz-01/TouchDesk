ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_by text NOT NULL DEFAULT '';
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_lpo text NOT NULL DEFAULT '';
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_notes text NOT NULL DEFAULT '';
