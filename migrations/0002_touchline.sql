-- Touchline business documents. Money is integer cents. Quantities live in JSON as milli-units.

create table if not exists companies (
  id text primary key,
  legal_name text not null,
  trading_name text not null,
  slogan text not null,
  po_box text not null,
  city text not null,
  country text not null default 'Kenya',
  phones text not null,
  email text not null,
  website text not null,
  kra_pin text not null default '',
  vat_number text not null default '',
  vat_rate_bps integer not null default 1600,
  bank_name text not null,
  bank_branch text not null,
  bank_po_box text not null default '',
  bank_account_name text not null,
  bank_account_number text not null,
  bank_code text not null,
  mpesa_paybill text not null,
  mpesa_account text not null,
  mpesa_business_name text not null,
  mpesa_contact text not null default '',
  default_terms text not null,
  default_validity_days integer not null default 14,
  default_deposit_percent integer not null default 50,
  session_idle_minutes integer not null default 60,
  quote_prefix_branding text not null default 'TBR-Q',
  quote_prefix_signage text not null default 'TSG-Q',
  job_prefix text not null default 'JOB',
  dn_prefix text not null default 'DN',
  inv_prefix text not null default 'INV',
  rct_prefix text not null default 'RCT',
  cn_prefix text not null default 'CN',
  po_prefix text not null default 'PO',
  public_request_token text not null,
  etims_mode text not null default 'mock',
  logo_company text,
  logo_branding text,
  logo_signage text,
  created_at timestamptz not null default now()
);

create unique index if not exists companies_singleton on companies ((1));

create table if not exists memberships (
  user_id text primary key,
  company_id text not null references companies (id),
  role text not null check (role in ('boss', 'admin', 'viewer')),
  created_at timestamptz not null default now()
);

create table if not exists allowed_emails (
  id text primary key,
  company_id text not null references companies (id),
  email text not null,
  role text not null check (role in ('boss', 'admin', 'viewer')),
  unique (company_id, email)
);

create table if not exists doc_sequences (
  company_id text not null,
  seq_key text not null,
  next_no integer not null,
  primary key (company_id, seq_key)
);

create table if not exists audit_log (
  id bigserial primary key,
  company_id text not null,
  user_id text not null,
  action text not null,
  entity text not null,
  entity_id text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists audit_company_idx on audit_log (company_id, id desc);

create table if not exists clients (
  id text primary key,
  company_id text not null,
  name text not null,
  trading_name text not null default '',
  kra_pin text not null default '',
  vat_status text not null default 'unknown',
  client_type text not null default 'Corporate',
  physical_address text not null default '',
  postal_address text not null default '',
  town text not null default '',
  industry text not null default '',
  notes text not null default '',
  payment_terms_days integer not null default 30,
  credit_limit_cents bigint,
  wht_enabled boolean not null default false,
  wht_rate_bps integer not null default 0,
  wht_vat_enabled boolean not null default false,
  wht_vat_rate_bps integer not null default 0,
  flag text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clients_company_idx on clients (company_id);

create table if not exists contacts (
  id text primary key,
  company_id text not null,
  client_id text not null,
  name text not null,
  job_title text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  email text not null default '',
  primary_quotes boolean not null default false,
  primary_invoices boolean not null default false
);

create index if not exists contacts_client_idx on contacts (client_id);

create table if not exists sites (
  id text primary key,
  company_id text not null,
  client_id text not null,
  name text not null,
  address text not null default '',
  contact_name text not null default '',
  phone text not null default ''
);

create index if not exists sites_client_idx on sites (client_id);

create table if not exists catalog_items (
  id text primary key,
  company_id text not null,
  division text not null,
  name text not null,
  description text not null default '',
  category text not null default '',
  pricing_type text not null,
  unit text not null default 'pcs',
  default_price_cents bigint not null default 0,
  default_cost_cents bigint not null default 0,
  vat_category text not null default 'standard',
  setup_fee_cents bigint not null default 0,
  breaks_json text not null default '[]',
  active boolean not null default true
);

create index if not exists catalog_company_idx on catalog_items (company_id);

create table if not exists quotations (
  id text primary key,
  company_id text not null,
  root_id text not null,
  number text not null default '',
  revision integer not null default 1,
  division text not null,
  client_id text not null,
  contact_id text,
  project_title text not null default '',
  client_ref text not null default '',
  status text not null,
  vat_mode text not null,
  discount_kind text not null default 'none',
  discount_value integer not null default 0,
  selected_options text not null default 'A',
  validity_until date,
  terms text not null default '',
  internal_notes text not null default '',
  cost_notes text not null default '',
  prepared_by text not null default '',
  lines_json text not null,
  totals_json text not null,
  is_template boolean not null default false,
  template_name text not null default '',
  tender boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists quotations_number_rev
  on quotations (company_id, number, revision)
  where number <> '';

create index if not exists quotations_company_idx on quotations (company_id, created_at desc);

create table if not exists jobs (
  id text primary key,
  company_id text not null,
  number text not null,
  quote_id text not null,
  client_id text not null,
  division text not null,
  title text not null,
  lpo_number text not null default '',
  stage text not null,
  deadline date,
  priority text not null default 'normal',
  assignee text not null default '',
  notes text not null default '',
  artwork_approved boolean not null default false,
  artwork_approved_at text not null default '',
  measurements text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_company_idx on jobs (company_id);

create table if not exists delivery_notes (
  id text primary key,
  company_id text not null,
  number text not null,
  job_id text not null,
  client_id text not null,
  division text not null,
  status text not null,
  doc_date date not null,
  lpo_number text not null default '',
  invoice_number text not null default '',
  recipient_name text not null default '',
  delivery_address text not null default '',
  lines_json text not null,
  signature_data text not null default '',
  signed_name text not null default '',
  signed_at text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists dn_company_idx on delivery_notes (company_id);

create table if not exists invoices (
  id text primary key,
  company_id text not null,
  number text not null default '',
  kind text not null,
  status text not null,
  division text not null,
  client_id text not null,
  contact_id text,
  quote_id text,
  job_id text,
  project_title text not null default '',
  lpo_number text not null default '',
  delivery_note_number text not null default '',
  doc_date date,
  due_date date,
  vat_mode text not null,
  discount_kind text not null default 'none',
  discount_value integer not null default 0,
  lines_json text not null,
  totals_json text not null,
  terms text not null default '',
  etims_control text not null default '',
  etims_qr text not null default '',
  etims_provider text not null default '',
  void_reason text not null default '',
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists invoices_number_unique
  on invoices (company_id, number)
  where number <> '';

create index if not exists invoices_company_idx on invoices (company_id);

create table if not exists credit_notes (
  id text primary key,
  company_id text not null,
  number text not null,
  invoice_id text not null,
  client_id text not null,
  reason text not null,
  amount_cents bigint not null,
  status text not null default 'issued',
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists payments (
  id text primary key,
  company_id text not null,
  client_id text not null,
  invoice_id text,
  amount_cents bigint not null,
  method text not null,
  reference text not null default '',
  paid_on date not null,
  status text not null default 'posted',
  void_reason text not null default '',
  created_by text not null,
  created_at timestamptz not null default now()
);

create index if not exists payments_invoice_idx on payments (invoice_id);

create table if not exists receipts (
  id text primary key,
  company_id text not null,
  number text not null,
  payment_id text not null,
  client_id text not null,
  invoice_id text,
  amount_cents bigint not null,
  status text not null default 'issued',
  snapshot_json text not null,
  created_at timestamptz not null default now()
);

create table if not exists requests (
  id text primary key,
  company_id text not null,
  source text not null,
  contact_name text not null default '',
  company_name text not null default '',
  phone text not null default '',
  email text not null default '',
  product text not null default '',
  quantity text not null default '',
  deadline text not null default '',
  message text not null default '',
  division text not null default 'branding',
  status text not null default 'new',
  quote_id text,
  created_at timestamptz not null default now()
);

create index if not exists requests_company_idx on requests (company_id);

create table if not exists suppliers (
  id text primary key,
  company_id text not null,
  name text not null,
  phone text not null default '',
  email text not null default '',
  notes text not null default '',
  active boolean not null default true
);

create table if not exists purchases (
  id text primary key,
  company_id text not null,
  number text not null,
  supplier_id text not null,
  job_id text,
  description text not null,
  amount_cents bigint not null,
  status text not null default 'issued',
  created_at timestamptz not null default now()
);

create table if not exists expenses (
  id text primary key,
  company_id text not null,
  job_id text not null,
  category text not null,
  description text not null default '',
  amount_cents bigint not null,
  spent_on date not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists compliance_docs (
  id text primary key,
  company_id text not null,
  name text not null,
  reference text not null default '',
  expires_on date,
  notes text not null default ''
);

create table if not exists files (
  id text primary key,
  company_id text not null,
  entity text not null,
  entity_id text not null,
  label text not null default '',
  filename text not null,
  mime text not null,
  data_base64 text not null,
  created_by text not null,
  created_at timestamptz not null default now()
);

create index if not exists files_entity_idx on files (company_id, entity, entity_id);

create table if not exists share_links (
  token text primary key,
  company_id text not null,
  kind text not null,
  doc_id text not null,
  created_at timestamptz not null default now()
);
