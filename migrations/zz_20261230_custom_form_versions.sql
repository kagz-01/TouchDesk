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

WITH existing_templates AS (
  SELECT
    id,
    company_id,
    name,
    category,
    description,
    created_by,
    created_at,
    fields_json::jsonb AS schema
  FROM custom_form_templates
)
INSERT INTO custom_form_template_versions (
  company_id, template_id, version, snapshot_json, changed_by, created_at
)
SELECT
  company_id,
  id,
  1,
  jsonb_build_object(
    'name', name,
    'category', category,
    'description', description,
    'sections', CASE
      WHEN jsonb_typeof(schema) = 'array'
        THEN jsonb_build_array(jsonb_build_object('id', 'section-general', 'label', 'General'))
      ELSE COALESCE(
        schema -> 'sections',
        jsonb_build_array(jsonb_build_object('id', 'section-general', 'label', 'General'))
      )
    END,
    'fields', CASE
      WHEN jsonb_typeof(schema) = 'array' THEN schema
      ELSE schema -> 'fields'
    END
  )::text,
  created_by,
  created_at
FROM existing_templates
ON CONFLICT (company_id, template_id, version) DO NOTHING;
