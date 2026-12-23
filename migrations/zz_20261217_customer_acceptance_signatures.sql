ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_signature text NOT NULL DEFAULT '';
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS accepted_stamp_data text NOT NULL DEFAULT '';

ALTER TABLE rate_cards
  ADD COLUMN IF NOT EXISTS accepted_by text NOT NULL DEFAULT '';
ALTER TABLE rate_cards
  ADD COLUMN IF NOT EXISTS accepted_designation text NOT NULL DEFAULT '';
ALTER TABLE rate_cards
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
ALTER TABLE rate_cards
  ADD COLUMN IF NOT EXISTS accepted_signature text NOT NULL DEFAULT '';
ALTER TABLE rate_cards
  ADD COLUMN IF NOT EXISTS accepted_stamp_data text NOT NULL DEFAULT '';
