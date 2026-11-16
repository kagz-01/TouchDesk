-- ------------------------------------------------------------------------------
-- RATE CARDS (Master Tariffs & Client Negotiated Framework Agreements)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rate_cards (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'master',
  division text NOT NULL DEFAULT 'all',
  client_id text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  valid_from date,
  valid_until date,
  currency text NOT NULL DEFAULT 'KES',
  vat_mode text NOT NULL DEFAULT 'exclusive',
  terms text NOT NULL DEFAULT '',
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rc_company_idx ON rate_cards (company_id);
CREATE INDEX IF NOT EXISTS rc_client_idx ON rate_cards (company_id, client_id);

CREATE TABLE IF NOT EXISTS rate_card_items (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  rate_card_id text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  pricing_type text NOT NULL DEFAULT 'piece',
  unit text NOT NULL DEFAULT 'pcs',
  base_rate_cents bigint NOT NULL DEFAULT 0,
  setup_fee_cents bigint NOT NULL DEFAULT 0,
  min_order_qty integer NOT NULL DEFAULT 1,
  tiers_json text NOT NULL DEFAULT '[]',
  notes text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rci_card_idx ON rate_card_items (company_id, rate_card_id);

