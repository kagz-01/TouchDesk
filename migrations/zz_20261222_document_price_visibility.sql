alter table quotations add column if not exists show_unit_price boolean NOT NULL DEFAULT true;
alter table quotations add column if not exists show_line_total boolean NOT NULL DEFAULT true;

alter table invoices add column if not exists show_unit_price boolean NOT NULL DEFAULT true;
alter table invoices add column if not exists show_line_total boolean NOT NULL DEFAULT true;

alter table job_cards add column if not exists show_unit_price boolean NOT NULL DEFAULT true;
alter table job_cards add column if not exists show_line_total boolean NOT NULL DEFAULT true;
