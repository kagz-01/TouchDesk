ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS division_branding_label text NOT NULL DEFAULT 'Branding',
  ADD COLUMN IF NOT EXISTS division_signage_label text NOT NULL DEFAULT 'Signage';

UPDATE companies
SET division_branding_label = 'Touchline Branding',
    division_signage_label = 'Touchline Signage'
WHERE legal_name = 'Touchline Branding Limited'
  AND division_branding_label = 'Branding'
  AND division_signage_label = 'Signage';
