-- Section Groups & Boss Breakdown Toggler for Quotations & Invoices
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS breakdown_display_mode text NOT NULL DEFAULT 'summary';

ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS breakdown_display_mode text NOT NULL DEFAULT 'summary';
