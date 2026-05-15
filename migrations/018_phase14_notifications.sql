-- 018_phase14_notifications.sql

ALTER TABLE public.system_notifications ADD COLUMN IF NOT EXISTS category text DEFAULT 'SYSTEM';
ALTER TABLE public.system_notifications ADD COLUMN IF NOT EXISTS signal text;
ALTER TABLE public.system_notifications ADD COLUMN IF NOT EXISTS link_target text;
