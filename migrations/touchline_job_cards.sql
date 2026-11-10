-- Job Cards Migration
ALTER TABLE companies ADD COLUMN IF NOT EXISTS jc_prefix text NOT NULL DEFAULT 'JC';

CREATE TABLE IF NOT EXISTS job_cards (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  job_id text NOT NULL DEFAULT '',
  quote_id text NOT NULL DEFAULT '',
  client_id text NOT NULL,
  division text NOT NULL DEFAULT 'branding',
  status text NOT NULL DEFAULT 'draft',
  doc_date date NOT NULL,
  date_work_ready text NOT NULL DEFAULT '',
  repairs_works text NOT NULL DEFAULT '',
  company_rep text NOT NULL DEFAULT '',
  company_rep_date text NOT NULL DEFAULT '',
  pricing_mode text NOT NULL DEFAULT 'with_prices',
  lines_json text NOT NULL,
  subtotal_cents integer NOT NULL DEFAULT 0,
  vat_cents integer NOT NULL DEFAULT 0,
  grand_cents integer NOT NULL DEFAULT 0,
  client_comments text NOT NULL DEFAULT '',
  client_name text NOT NULL DEFAULT '',
  client_designation text NOT NULL DEFAULT '',
  client_signature text NOT NULL DEFAULT '',
  client_signed_at text NOT NULL DEFAULT '',
  internal_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jc_company_idx ON job_cards (company_id);

