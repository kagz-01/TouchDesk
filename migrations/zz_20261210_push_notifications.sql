CREATE TABLE IF NOT EXISTS push_subscriptions (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  user_id text NOT NULL,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  categories_json text NOT NULL DEFAULT '[]',
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS push_subscriptions_company_user_idx
  ON push_subscriptions (company_id, user_id, enabled);

CREATE TABLE IF NOT EXISTS push_notification_outbox (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'delivery_accepted',
    'payment_recorded',
    'payment_verified',
    'goods_received',
    'job_completed',
    'quote_accepted'
  )),
  record_id text NOT NULL,
  target_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  sent_at timestamptz,
  failed_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  UNIQUE (company_id, event_type, record_id)
);

CREATE INDEX IF NOT EXISTS push_notification_outbox_pending_idx
  ON push_notification_outbox (created_at)
  WHERE sent_at IS NULL AND failed_at IS NULL;
