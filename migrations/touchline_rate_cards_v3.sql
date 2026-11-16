-- Rate Cards v3: Add code column to rate_cards for tariff reference identification
ALTER TABLE rate_cards 
  ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '';

