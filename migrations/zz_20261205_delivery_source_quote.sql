ALTER TABLE delivery_notes
  ADD COLUMN IF NOT EXISTS source_quote_id text;
