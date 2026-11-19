-- Catalog: Add breakdown_items_json to catalog_items for downward component breakdowns (BOM)
ALTER TABLE catalog_items
  ADD COLUMN IF NOT EXISTS breakdown_items_json text NOT NULL DEFAULT '[]';

-- Suppliers: Add category, kra_pin, address, materials_json to suppliers
ALTER TABLE suppliers
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Materials',
  ADD COLUMN IF NOT EXISTS kra_pin text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS materials_json text NOT NULL DEFAULT '[]';
