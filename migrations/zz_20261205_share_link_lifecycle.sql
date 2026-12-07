ALTER TABLE share_links
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

CREATE TABLE IF NOT EXISTS share_link_accesses (
  id bigserial PRIMARY KEY,
  token text NOT NULL REFERENCES share_links (token) ON DELETE CASCADE,
  accessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS share_link_accesses_token_idx
  ON share_link_accesses (token, accessed_at);
