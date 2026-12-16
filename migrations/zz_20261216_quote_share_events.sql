CREATE TABLE IF NOT EXISTS quote_share_events (
  id bigserial PRIMARY KEY,
  company_id text NOT NULL,
  quote_id text NOT NULL,
  recipient_email text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp', 'share_sheet')),
  sent_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS quote_share_events_recipient_idx
  ON quote_share_events (company_id, lower(recipient_email), quote_id);

ALTER TABLE quote_share_events ENABLE ROW LEVEL SECURITY;
