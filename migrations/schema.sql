-- ==============================================================================
-- TouchDesk Unified Database Schema (schema.sql)
-- Target: PostgreSQL / Supabase
-- App Domain: https://desk.touchlineltd.co.ke
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. BETTER AUTH (Authentication & Session Tables)
-- Note: Table & column names are double-quoted for camelCase preservation.
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "user" (
  "id" text NOT NULL PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  "image" text,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS "session" (
  "id" text NOT NULL PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" text NOT NULL PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" text NOT NULL PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamptz DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS "passkey" (
  "id" text NOT NULL PRIMARY KEY,
  "name" text,
  "publicKey" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "webauthnUserID" text NOT NULL,
  "counter" integer NOT NULL DEFAULT 0,
  "deviceType" text NOT NULL,
  "backedUp" boolean NOT NULL DEFAULT false,
  "transports" text,
  "createdAt" timestamptz DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session" ("userId");
CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account" ("userId");
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier");
CREATE INDEX IF NOT EXISTS "passkey_userId_idx" ON "passkey" ("userId");


-- ------------------------------------------------------------------------------
-- 2. TOUCHLINE COMPANY & TENANT CONFIGURATION
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS companies (
  id text PRIMARY KEY,
  legal_name text NOT NULL,
  trading_name text NOT NULL,
  slogan text NOT NULL,
  po_box text NOT NULL,
  city text NOT NULL,
  country text NOT NULL DEFAULT 'Kenya',
  phones text NOT NULL,
  email text NOT NULL,
  website text NOT NULL,
  kra_pin text NOT NULL DEFAULT '',
  vat_number text NOT NULL DEFAULT '',
  vat_rate_bps integer NOT NULL DEFAULT 1600,
  currency_code text NOT NULL DEFAULT 'KES',
  currency_symbol text NOT NULL DEFAULT '',
  bank_name text NOT NULL,
  bank_branch text NOT NULL,
  bank_po_box text NOT NULL DEFAULT '',
  bank_account_name text NOT NULL,
  bank_account_number text NOT NULL,
  bank_code text NOT NULL,
  mpesa_paybill text NOT NULL,
  mpesa_account text NOT NULL,
  mpesa_business_name text NOT NULL,
  mpesa_contact text NOT NULL DEFAULT '',
  default_terms text NOT NULL,
  default_validity_days integer NOT NULL DEFAULT 14,
  default_deposit_percent integer NOT NULL DEFAULT 50,
  session_idle_minutes integer NOT NULL DEFAULT 60,
  admin_approval_limit_cents bigint NOT NULL DEFAULT 0,
  quote_prefix_branding text NOT NULL DEFAULT 'TBR-Q',
  quote_prefix_signage text NOT NULL DEFAULT 'TSG-Q',
  division_branding_label text NOT NULL DEFAULT 'Branding',
  division_signage_label text NOT NULL DEFAULT 'Signage',
  job_stage_config_json text NOT NULL DEFAULT '[]',
  workspace_config_json text NOT NULL DEFAULT '',
  job_prefix text NOT NULL DEFAULT 'JOB',
  jc_prefix text NOT NULL DEFAULT 'JC',
  dn_prefix text NOT NULL DEFAULT 'DN',
  inv_prefix text NOT NULL DEFAULT 'INV',
  rct_prefix text NOT NULL DEFAULT 'RCT',
  cn_prefix text NOT NULL DEFAULT 'CN',
  po_prefix text NOT NULL DEFAULT 'PO',
  public_request_token text NOT NULL,
  etims_mode text NOT NULL DEFAULT 'mock',
  logo_company text,
  logo_branding text,
  logo_signage text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  company_id text NOT NULL REFERENCES companies (id),
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('boss', 'admin', 'sales', 'operations', 'finance', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS company_membership_selection (
  user_id text PRIMARY KEY,
  company_id text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS allowed_emails (
  id text PRIMARY KEY,
  company_id text NOT NULL REFERENCES companies (id),
  email text NOT NULL,
  role text NOT NULL CHECK (role IN ('boss', 'admin', 'sales', 'operations', 'finance', 'viewer')),
  UNIQUE (company_id, email)
);

CREATE TABLE IF NOT EXISTS company_roles (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  permissions_json text NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, slug)
);

CREATE INDEX IF NOT EXISTS company_roles_company_idx
  ON company_roles (company_id, active, slug);

CREATE TABLE IF NOT EXISTS company_databases (
  company_id text PRIMARY KEY,
  database_slug text NOT NULL UNIQUE,
  database_secret_ref text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'provisioning'
    CHECK (status IN ('provisioning', 'active', 'suspended', 'archived')),
  provisioned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS company_databases_status_idx
  ON company_databases (status, database_slug);

CREATE TABLE IF NOT EXISTS doc_sequences (
  company_id text NOT NULL,
  seq_key text NOT NULL,
  next_no integer NOT NULL,
  PRIMARY KEY (company_id, seq_key)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  company_id text NOT NULL,
  user_id text NOT NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL DEFAULT '',
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_company_idx ON audit_log (company_id, id DESC);


-- ------------------------------------------------------------------------------
-- 3. CLIENTS, CONTACTS & SITES
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS clients (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  trading_name text NOT NULL DEFAULT '',
  kra_pin text NOT NULL DEFAULT '',
  vat_status text NOT NULL DEFAULT 'unknown',
  client_type text NOT NULL DEFAULT 'Corporate',
  physical_address text NOT NULL DEFAULT '',
  postal_address text NOT NULL DEFAULT '',
  town text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  payment_terms_days integer NOT NULL DEFAULT 30,
  credit_limit_cents bigint,
  wht_enabled boolean NOT NULL DEFAULT false,
  wht_rate_bps integer NOT NULL DEFAULT 0,
  wht_vat_enabled boolean NOT NULL DEFAULT false,
  wht_vat_rate_bps integer NOT NULL DEFAULT 0,
  flag text NOT NULL DEFAULT 'active',
  logo_url text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS clients_company_idx ON clients (company_id);

CREATE TABLE IF NOT EXISTS contacts (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  client_id text NOT NULL,
  name text NOT NULL,
  job_title text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  primary_quotes boolean NOT NULL DEFAULT false,
  primary_invoices boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS contacts_client_idx ON contacts (client_id);

CREATE TABLE IF NOT EXISTS sites (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  client_id text NOT NULL,
  name text NOT NULL,
  address text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS sites_client_idx ON sites (client_id);


-- ------------------------------------------------------------------------------
-- 4. CATALOGUE & PRICE ITEMS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS catalog_items (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  division text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  pricing_type text NOT NULL,
  unit text NOT NULL DEFAULT 'pcs',
  default_price_cents bigint NOT NULL DEFAULT 0,
  default_cost_cents bigint NOT NULL DEFAULT 0,
  vat_category text NOT NULL DEFAULT 'standard',
  setup_fee_cents bigint NOT NULL DEFAULT 0,
  breaks_json text NOT NULL DEFAULT '[]',
  breakdown_items_json text NOT NULL DEFAULT '[]',
  active boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS catalog_company_idx ON catalog_items (company_id);


-- ------------------------------------------------------------------------------
-- 5. QUOTATIONS & WORKFLOW
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS quotations (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  root_id text NOT NULL,
  number text NOT NULL DEFAULT '',
  revision integer NOT NULL DEFAULT 1,
  division text NOT NULL,
  client_id text NOT NULL,
  contact_id text,
  project_title text NOT NULL DEFAULT '',
  client_ref text NOT NULL DEFAULT '',
  status text NOT NULL,
  vat_mode text NOT NULL,
  discount_kind text NOT NULL DEFAULT 'none',
  discount_value integer NOT NULL DEFAULT 0,
  selected_options text NOT NULL DEFAULT 'A',
  validity_until date,
  terms text NOT NULL DEFAULT '',
  internal_notes text NOT NULL DEFAULT '',
  cost_notes text NOT NULL DEFAULT '',
  prepared_by text NOT NULL DEFAULT '',
  lines_json text NOT NULL,
  totals_json text NOT NULL,
  is_template boolean NOT NULL DEFAULT false,
  template_name text NOT NULL DEFAULT '',
  tender boolean NOT NULL DEFAULT false,
  breakdown_display_mode text NOT NULL DEFAULT 'summary',
  show_unit_price boolean NOT NULL DEFAULT true,
  show_line_total boolean NOT NULL DEFAULT true,
  show_client_logo boolean DEFAULT true,
  created_by text NOT NULL,
  submitted_by text NOT NULL DEFAULT '',
  approved_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  accepted_by text NOT NULL DEFAULT '',
  accepted_at timestamptz,
  accepted_lpo text NOT NULL DEFAULT '',
  accepted_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS quotations_number_rev
  ON quotations (company_id, number, revision)
  WHERE number <> '';

CREATE INDEX IF NOT EXISTS quotations_company_idx ON quotations (company_id, created_at DESC);


-- ------------------------------------------------------------------------------
-- 5b. RATE CARDS & FRAMEWORK TARIFFS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS rate_cards (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  title text NOT NULL,
  code text NOT NULL DEFAULT '',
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
  floor_cost_cents bigint NOT NULL DEFAULT 0,
  size_spec text NOT NULL DEFAULT '',
  setup_fee_cents bigint NOT NULL DEFAULT 0,
  min_order_qty integer NOT NULL DEFAULT 1,
  tiers_json text NOT NULL DEFAULT '[]',
  breakdown_items_json text NOT NULL DEFAULT '[]',
  notes text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rci_card_idx ON rate_card_items (company_id, rate_card_id);


-- ------------------------------------------------------------------------------
-- 6. JOBS & PRODUCTION
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS jobs (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  quote_id text NOT NULL,
  client_id text NOT NULL,
  division text NOT NULL,
  title text NOT NULL,
  lpo_number text NOT NULL DEFAULT '',
  stage text NOT NULL,
  deadline date,
  priority text NOT NULL DEFAULT 'normal',
  assignee text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  payment_due_date date,
  is_tender boolean NOT NULL DEFAULT false,
  artwork_approved boolean NOT NULL DEFAULT false,
  artwork_approved_at text NOT NULL DEFAULT '',
  measurements text NOT NULL DEFAULT '',
  migration_source_ref text NOT NULL DEFAULT '',
  migration_quote_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jobs_company_idx ON jobs (company_id);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_migration_source_ref_unique
  ON jobs (
    company_id,
    lower(regexp_replace(btrim(migration_source_ref), '[[:space:]]+', ' ', 'g'))
  )
  WHERE btrim(migration_source_ref) <> '';
CREATE UNIQUE INDEX IF NOT EXISTS jobs_migration_quote_unique
  ON jobs (company_id, migration_quote_id)
  WHERE migration_quote_id IS NOT NULL;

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

CREATE TABLE IF NOT EXISTS job_readiness_items (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  label text NOT NULL,
  applicability text NOT NULL DEFAULT 'undecided'
    CHECK (applicability IN ('undecided', 'required', 'not_required')),
  progress text NOT NULL DEFAULT 'pending'
    CHECK (progress IN ('pending', 'received')),
  notes text NOT NULL DEFAULT '',
  created_by text NOT NULL,
  applicability_updated_by text NOT NULL DEFAULT '',
  progress_updated_by text NOT NULL DEFAULT '',
  applicability_updated_at timestamptz NOT NULL DEFAULT now(),
  progress_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archived_by text NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS job_readiness_items_company_job_idx
  ON job_readiness_items (company_id, job_id, created_at);

CREATE TABLE IF NOT EXISTS job_artwork_revisions (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  revision text NOT NULL,
  file_id text NOT NULL DEFAULT '',
  external_url text NOT NULL DEFAULT '',
  decision text NOT NULL DEFAULT 'pending'
    CHECK (decision IN ('pending', 'approved', 'changes_requested', 'rejected')),
  decision_note text NOT NULL DEFAULT '',
  is_current boolean NOT NULL DEFAULT true,
  submitted_by text NOT NULL,
  decided_by text NOT NULL DEFAULT '',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CHECK ((file_id <> '') <> (external_url <> ''))
);

CREATE UNIQUE INDEX IF NOT EXISTS job_artwork_revisions_label_unique
  ON job_artwork_revisions (company_id, job_id, revision);
CREATE UNIQUE INDEX IF NOT EXISTS job_artwork_revisions_current_unique
  ON job_artwork_revisions (company_id, job_id)
  WHERE is_current;
CREATE INDEX IF NOT EXISTS job_artwork_revisions_job_idx
  ON job_artwork_revisions (company_id, job_id, submitted_at);


-- ------------------------------------------------------------------------------
-- 6b. JOB CARDS (Production Specifications & Sign-Offs)
-- ------------------------------------------------------------------------------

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
  site_measurements text NOT NULL DEFAULT '',
  company_rep text NOT NULL DEFAULT '',
  company_rep_date text NOT NULL DEFAULT '',
  pricing_mode text NOT NULL DEFAULT 'with_prices',
  show_unit_price boolean NOT NULL DEFAULT true,
  show_line_total boolean NOT NULL DEFAULT true,
  lines_json text NOT NULL,
  subtotal_cents bigint NOT NULL DEFAULT 0,
  vat_cents bigint NOT NULL DEFAULT 0,
  grand_cents bigint NOT NULL DEFAULT 0,
  client_comments text NOT NULL DEFAULT '',
  client_name text NOT NULL DEFAULT '',
  client_designation text NOT NULL DEFAULT '',
  client_signature text NOT NULL DEFAULT '',
  client_signed_at text NOT NULL DEFAULT '',
  artwork_revision_id text NOT NULL DEFAULT '',
  internal_notes text NOT NULL DEFAULT '',
  prepared_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  stamp_data text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS jc_company_idx ON job_cards (company_id);
CREATE INDEX IF NOT EXISTS jc_job_idx ON job_cards (company_id, job_id);


-- ------------------------------------------------------------------------------
-- 7. DELIVERIES, INVOICES, CREDIT NOTES & PAYMENTS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS delivery_notes (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  job_id text NOT NULL,
  source_quote_id text,
  client_id text NOT NULL,
  division text NOT NULL,
  status text NOT NULL,
  doc_date date NOT NULL,
  lpo_number text NOT NULL DEFAULT '',
  invoice_number text NOT NULL DEFAULT '',
  recipient_name text NOT NULL DEFAULT '',
  delivery_address text NOT NULL DEFAULT '',
  driver_name text NOT NULL DEFAULT '',
  driver_phone text NOT NULL DEFAULT '',
  vehicle_reg text NOT NULL DEFAULT '',
  dispatched_at text NOT NULL DEFAULT '',
  lines_json text NOT NULL,
  signature_data text NOT NULL DEFAULT '',
  signed_name text NOT NULL DEFAULT '',
  signed_at text NOT NULL DEFAULT '',
  receiver_title text NOT NULL DEFAULT '',
  stamp_data text NOT NULL DEFAULT '',
  goods_condition text NOT NULL DEFAULT '',
  prepared_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS dn_company_idx ON delivery_notes (company_id);

CREATE TABLE IF NOT EXISTS invoices (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL DEFAULT '',
  kind text NOT NULL,
  status text NOT NULL,
  division text NOT NULL,
  client_id text NOT NULL,
  contact_id text,
  quote_id text,
  job_id text,
  project_title text NOT NULL DEFAULT '',
  lpo_number text NOT NULL DEFAULT '',
  delivery_note_number text NOT NULL DEFAULT '',
  doc_date date,
  due_date date,
  vat_mode text NOT NULL,
  discount_kind text NOT NULL DEFAULT 'none',
  discount_value integer NOT NULL DEFAULT 0,
  lines_json text NOT NULL,
  totals_json text NOT NULL,
  terms text NOT NULL DEFAULT '',
  etims_control text NOT NULL DEFAULT '',
  etims_qr text NOT NULL DEFAULT '',
  etims_provider text NOT NULL DEFAULT '',
  void_reason text NOT NULL DEFAULT '',
  breakdown_display_mode text NOT NULL DEFAULT 'summary',
  show_unit_price boolean NOT NULL DEFAULT true,
  show_line_total boolean NOT NULL DEFAULT true,
  prepared_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_number_unique
  ON invoices (company_id, number)
  WHERE number <> '';

CREATE INDEX IF NOT EXISTS invoices_company_idx ON invoices (company_id);

CREATE TABLE IF NOT EXISTS credit_notes (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  invoice_id text NOT NULL,
  client_id text NOT NULL,
  reason text NOT NULL,
  amount_cents bigint NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  client_id text NOT NULL,
  invoice_id text,
  amount_cents bigint NOT NULL,
  method text NOT NULL,
  reference text NOT NULL DEFAULT '',
  paid_on date NOT NULL,
  status text NOT NULL DEFAULT 'posted',
  void_reason text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'recorded'
    CHECK (verification_status IN ('recorded', 'verified')),
  verification_reference text NOT NULL DEFAULT '',
  verified_by text NOT NULL DEFAULT '',
  verified_at timestamptz,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payments_invoice_idx ON payments (invoice_id);

CREATE TABLE IF NOT EXISTS receipts (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  payment_id text NOT NULL,
  client_id text NOT NULL,
  invoice_id text,
  amount_cents bigint NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  snapshot_json text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);


-- ------------------------------------------------------------------------------
-- 8. REQUESTS, SUPPLIERS, PURCHASES & COMPLIANCE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS requests (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  source text NOT NULL,
  request_type text NOT NULL DEFAULT 'quote',
  contact_name text NOT NULL DEFAULT '',
  company_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  product text NOT NULL DEFAULT '',
  quantity text NOT NULL DEFAULT '',
  deadline text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  division text NOT NULL DEFAULT 'branding',
  status text NOT NULL DEFAULT 'new',
  quote_id text,
  created_by text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS requests_company_idx ON requests (company_id);

CREATE TABLE IF NOT EXISTS operational_forms (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  kind text NOT NULL,
  number text NOT NULL DEFAULT '',
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  priority text NOT NULL DEFAULT 'normal',
  department text NOT NULL DEFAULT '',
  requester_name text NOT NULL DEFAULT '',
  requested_for text NOT NULL DEFAULT '',
  due_date text NOT NULL DEFAULT '',
  supplier_id text,
  job_id text,
  quote_id text,
  invoice_id text,
  payload_json text NOT NULL DEFAULT '{}',
  prepared_by text NOT NULL DEFAULT '',
  submitted_by text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  approved_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  rejected_reason text NOT NULL DEFAULT '',
  cancelled_reason text NOT NULL DEFAULT '',
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS operational_forms_company_kind_idx
  ON operational_forms (company_id, kind);
CREATE INDEX IF NOT EXISTS operational_forms_company_status_idx
  ON operational_forms (company_id, status);

CREATE TABLE IF NOT EXISTS custom_form_templates (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'General',
  description text NOT NULL DEFAULT '',
  fields_json text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  published boolean NOT NULL DEFAULT false,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS custom_form_templates_company_name_idx
  ON custom_form_templates (company_id, lower(name))
  WHERE active = true;
CREATE INDEX IF NOT EXISTS custom_form_templates_company_active_idx
  ON custom_form_templates (company_id, active, category, name);

CREATE TABLE IF NOT EXISTS custom_form_template_versions (
  company_id text NOT NULL,
  template_id text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  snapshot_json text NOT NULL,
  changed_by text NOT NULL DEFAULT '',
  changed_by_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, template_id, version)
);

CREATE INDEX IF NOT EXISTS custom_form_template_versions_company_template_idx
  ON custom_form_template_versions (company_id, template_id, version DESC);

CREATE TABLE IF NOT EXISTS custom_form_submissions (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  template_id text NOT NULL,
  template_name text NOT NULL,
  template_snapshot_json text NOT NULL,
  number text NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'cancelled')),
  values_json text NOT NULL DEFAULT '{}',
  created_by text NOT NULL,
  submitted_by text NOT NULL DEFAULT '',
  submitted_at timestamptz,
  approved_by text NOT NULL DEFAULT '',
  approved_by_name text NOT NULL DEFAULT '',
  approved_at timestamptz,
  rejected_reason text NOT NULL DEFAULT '',
  cancelled_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (company_id, number)
);

CREATE INDEX IF NOT EXISTS custom_form_submissions_company_status_idx
  ON custom_form_submissions (company_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS custom_form_submissions_company_template_idx
  ON custom_form_submissions (company_id, template_id, created_at DESC);

CREATE TABLE IF NOT EXISTS suppliers (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Materials',
  kra_pin text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  materials_json text NOT NULL DEFAULT '[]',
  notes text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS purchases (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  number text NOT NULL,
  supplier_id text NOT NULL,
  job_id text,
  description text NOT NULL,
  amount_cents bigint NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  amount_cents bigint NOT NULL,
  spent_on date NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_quality_checks (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  job_id text NOT NULL,
  check_point text NOT NULL,
  outcome text NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'pass', 'fail', 'exception')),
  notes text NOT NULL DEFAULT '',
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS job_quality_checks_company_job_idx
  ON job_quality_checks (company_id, job_id, recorded_at);

CREATE TABLE IF NOT EXISTS compliance_docs (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  name text NOT NULL,
  reference text NOT NULL DEFAULT '',
  expires_on date,
  notes text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS files (
  id text PRIMARY KEY,
  company_id text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  label text NOT NULL DEFAULT '',
  filename text NOT NULL,
  mime text NOT NULL,
  data_base64 text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS files_entity_idx ON files (company_id, entity, entity_id);

CREATE TABLE IF NOT EXISTS share_links (
  token text PRIMARY KEY,
  company_id text NOT NULL,
  kind text NOT NULL,
  doc_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS share_link_accesses (
  id bigserial PRIMARY KEY,
  token text NOT NULL REFERENCES share_links (token) ON DELETE CASCADE,
  accessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS share_link_accesses_token_idx ON share_link_accesses (token, accessed_at);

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

-- Internal schema version tracking table
CREATE TABLE IF NOT EXISTS _migrations (
  name text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Enable Row Level Security (RLS) on all public tables & revoke PostgREST anon/authenticated access
DO $$
DECLARE
    tbl record;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
    END LOOP;
END $$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
        REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM anon;
        REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
        REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM authenticated;
        REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated;
    END IF;
END $$;


