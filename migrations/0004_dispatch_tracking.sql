-- Driver dispatch & transit tracking columns on delivery_notes
alter table delivery_notes add column if not exists driver_name text not null default '';
alter table delivery_notes add column if not exists driver_phone text not null default '';
alter table delivery_notes add column if not exists vehicle_reg text not null default '';
alter table delivery_notes add column if not exists dispatched_at text not null default '';

