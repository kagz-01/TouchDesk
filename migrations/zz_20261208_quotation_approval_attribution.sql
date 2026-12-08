ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS submitted_by text NOT NULL DEFAULT '';
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS approved_by text NOT NULL DEFAULT '';
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;
