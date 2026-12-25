-- ============================================================
-- Migration: Built-in Demo Payment (replaces Razorpay checkout)
-- Safe & idempotent: run this in Supabase SQL Editor if you
-- already applied the earlier supabase/schema.sql.
-- ============================================================

-- 1. Add generic `payment_id` column to public.orders (keeps existing columns intact)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_id text;

-- 2. Backfill `payment_id` from any existing `razorpay_payment_id` values
UPDATE public.orders
SET payment_id = razorpay_payment_id
WHERE payment_id IS NULL AND razorpay_payment_id IS NOT NULL;

-- 3. Switch defaults on public.orders to the built-in demo payment flow
ALTER TABLE public.orders
  ALTER COLUMN payment_provider SET DEFAULT 'demo_builtin';

ALTER TABLE public.orders
  ALTER COLUMN payment_method_label SET DEFAULT 'Demo Payment';

-- 4. Optional index for payment ID lookups
CREATE INDEX IF NOT EXISTS idx_orders_payment_id ON public.orders(payment_id);

-- 5. Keep Row Level Security enabled and least-privilege grants unchanged
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.orders TO authenticated;
GRANT ALL PRIVILEGES ON TABLE public.orders TO service_role;
