-- Rate Cards v2: Add floor_cost_cents (internal COGS) and size_spec to rate_card_items
ALTER TABLE rate_card_items 
  ADD COLUMN IF NOT EXISTS floor_cost_cents bigint NOT NULL DEFAULT 0;

ALTER TABLE rate_card_items
  ADD COLUMN IF NOT EXISTS size_spec text NOT NULL DEFAULT '';
