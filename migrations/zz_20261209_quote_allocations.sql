CREATE TABLE IF NOT EXISTS quote_allocations (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  quote_id text NOT NULL,
  child_type text NOT NULL CHECK (child_type IN ('job', 'delivery')),
  child_id text NOT NULL,
  source_line_id text NOT NULL DEFAULT '',
  qty_milli bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quote_allocations_company_quote_idx
  ON quote_allocations (company_id, quote_id, source_line_id);
