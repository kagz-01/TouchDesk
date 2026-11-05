-- Add receiver designation, stamp photo and goods-condition notes to delivery notes
ALTER TABLE delivery_notes ADD COLUMN IF NOT EXISTS receiver_title text NOT NULL DEFAULT '';
ALTER TABLE delivery_notes ADD COLUMN IF NOT EXISTS stamp_data text NOT NULL DEFAULT '';
ALTER TABLE delivery_notes ADD COLUMN IF NOT EXISTS goods_condition text NOT NULL DEFAULT '';
