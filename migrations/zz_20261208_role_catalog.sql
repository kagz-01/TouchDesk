ALTER TABLE memberships DROP CONSTRAINT IF EXISTS memberships_role_check;
ALTER TABLE memberships
  ADD CONSTRAINT memberships_role_check
  CHECK (role IN ('boss', 'admin', 'sales', 'operations', 'finance', 'viewer'));

ALTER TABLE allowed_emails DROP CONSTRAINT IF EXISTS allowed_emails_role_check;
ALTER TABLE allowed_emails
  ADD CONSTRAINT allowed_emails_role_check
  CHECK (role IN ('boss', 'admin', 'sales', 'operations', 'finance', 'viewer'));
