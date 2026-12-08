ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS admin_approval_limit_cents bigint NOT NULL DEFAULT 0;
