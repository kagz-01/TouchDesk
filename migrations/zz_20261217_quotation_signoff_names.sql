ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS approved_by_name text NOT NULL DEFAULT '';
