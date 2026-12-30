ALTER TABLE custom_form_templates
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS custom_form_templates_company_published_idx
  ON custom_form_templates (company_id, published, category, name)
  WHERE active = true AND published = true;
