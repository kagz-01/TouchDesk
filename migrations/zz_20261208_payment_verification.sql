ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'recorded'
  CHECK (verification_status IN ('recorded', 'verified'));
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS verification_reference text NOT NULL DEFAULT '';
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS verified_by text NOT NULL DEFAULT '';
ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;
