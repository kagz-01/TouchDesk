-- Rate Cards: Add breakdown_items_json column to rate_card_items for downward component breakdowns
ALTER TABLE rate_card_items
  ADD COLUMN IF NOT EXISTS breakdown_items_json text NOT NULL DEFAULT '[]';
