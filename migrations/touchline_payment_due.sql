-- Payment due date & tender flag on jobs
-- Allows recording an agreed custom payment date (e.g. 30/60 days after delivery for tenders)
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS payment_due_date date;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS is_tender boolean NOT NULL DEFAULT false;


-- Company stamp on job cards (matches delivery notes)
ALTER TABLE job_cards ADD COLUMN IF NOT EXISTS stamp_data text NOT NULL DEFAULT '';
