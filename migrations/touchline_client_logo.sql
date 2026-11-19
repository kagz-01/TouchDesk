-- Migration: Add client corporate logo and document co-branding visibility toggle

ALTER TABLE clients ADD COLUMN IF NOT EXISTS logo_url text DEFAULT '';
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS show_client_logo boolean DEFAULT true;
