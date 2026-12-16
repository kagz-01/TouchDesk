ALTER TABLE requests
  ADD COLUMN IF NOT EXISTS request_type text NOT NULL DEFAULT 'quote';

CREATE TABLE IF NOT EXISTS customer_document_share_events (
  id bigserial PRIMARY KEY,
  company_id text NOT NULL,
  document_kind text NOT NULL CHECK (
    document_kind IN ('quote', 'invoice', 'delivery', 'receipt', 'statement', 'jobcard', 'ratecard')
  ),
  document_id text NOT NULL,
  recipient_email text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp', 'share_sheet')),
  sent_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customer_document_share_events_recipient_idx
  ON customer_document_share_events (company_id, lower(recipient_email), document_kind, document_id);

ALTER TABLE customer_document_share_events ENABLE ROW LEVEL SECURITY;
