-- ============================================================
-- ReWear Marketplace — Complete Supabase Schema + RLS + Storage
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New Query)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------
-- 1. PROFILES (public storefront fields only — NO email/PII)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  handle text UNIQUE NOT NULL,
  avatar_url text,
  city text NOT NULL DEFAULT 'Bengaluru',
  verified boolean NOT NULL DEFAULT false,
  rating numeric(2,1) NOT NULL DEFAULT 0.0 CHECK (rating >= 0 AND rating <= 5),
  review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  items_sold integer NOT NULL DEFAULT 0 CHECK (items_sold >= 0),
  reply_time text NOT NULL DEFAULT '~30 mins',
  member_since text NOT NULL DEFAULT to_char(now(), 'Mon YYYY'),
  is_demo_seller boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Automatically create a profile row on signup if one doesn't exist
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  base_name text;
  base_handle text;
BEGIN
  base_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );
  base_handle := lower(regexp_replace(
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'handle'), ''), base_name),
    '[^a-zA-Z0-9]+', '', 'g'
  ));
  IF length(base_handle) < 3 THEN
    base_handle := 'rewear' || substr(NEW.id::text, 1, 6);
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE handle = '@' || base_handle) THEN
    base_handle := base_handle || substr(NEW.id::text, 1, 4);
  END IF;

  INSERT INTO public.profiles (id, full_name, handle, city, avatar_url)
  VALUES (
    NEW.id,
    base_name,
    '@' || base_handle,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'city'), ''), 'Bengaluru'),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- 2. PRODUCTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  brand text NOT NULL,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('jackets','shoes','bags','dresses','tops','shades')),
  size text NOT NULL,
  price integer NOT NULL CHECK (price > 0),
  original_price integer NOT NULL CHECK (original_price >= price),
  condition text NOT NULL CHECK (condition IN ('Like New','Good','Used')),
  condition_meaning text NOT NULL,
  flaws jsonb NOT NULL DEFAULT '[]'::jsonb,
  images text[] NOT NULL CHECK (array_length(images, 1) >= 1),
  image_labels text[] NOT NULL DEFAULT ARRAY[]::text[],
  description text NOT NULL DEFAULT '',
  measurements text NOT NULL DEFAULT '',
  fabric text NOT NULL DEFAULT '',
  color text NOT NULL DEFAULT '',
  shipping_days text NOT NULL DEFAULT '2-4 business days',
  shipping_fee integer NOT NULL DEFAULT 49 CHECK (shipping_fee >= 0),
  protection_fee integer NOT NULL DEFAULT 25 CHECK (protection_fee >= 0),
  likes_count integer NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  is_featured boolean NOT NULL DEFAULT false,
  is_recommended boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','reserved','sold')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_price ON public.products(price);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON public.products(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_seller_id ON public.products(seller_id);

-- ------------------------------------------------------------
-- 3. WISHLISTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

-- Keep products.likes_count in sync automatically
CREATE OR REPLACE FUNCTION public.sync_product_likes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.products SET likes_count = likes_count + 1 WHERE id = NEW.product_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.products SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.product_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_wishlist_likes ON public.wishlists;
CREATE TRIGGER trg_wishlist_likes
  AFTER INSERT OR DELETE ON public.wishlists
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_likes();

-- ------------------------------------------------------------
-- 4. ADDRESSES (shipping addresses — NEVER payment info)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text NOT NULL DEFAULT '',
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- 5. CONVERSATIONS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_message_text text NOT NULL DEFAULT '',
  last_message_at timestamptz NOT NULL DEFAULT now(),
  buyer_unread integer NOT NULL DEFAULT 0 CHECK (buyer_unread >= 0),
  seller_unread integer NOT NULL DEFAULT 0 CHECK (seller_unread >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, buyer_id),
  CHECK (buyer_id <> seller_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_buyer ON public.conversations(buyer_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_seller ON public.conversations(seller_id, last_message_at DESC);

-- ------------------------------------------------------------
-- 6. OFFERS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount > 0),
  original_price integer NOT NULL CHECK (original_price > 0),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (buyer_id <> seller_id)
);

-- Enforce strict offer status transitions
CREATE OR REPLACE FUNCTION public.enforce_offer_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Secret key / service role (Edge Functions) may complete or update offers
  IF current_setting('request.jwt.claim.role', true) = 'service_role'
     OR current_setting('role', true) = 'service_role'
     OR current_user = 'service_role' THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  -- Immutable fields check
  IF NEW.amount <> OLD.amount OR NEW.product_id <> OLD.product_id OR NEW.buyer_id <> OLD.buyer_id OR NEW.seller_id <> OLD.seller_id THEN
    RAISE EXCEPTION 'Offer terms cannot be modified';
  END IF;

  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending offers can be updated';
  END IF;

  -- Buyer may ONLY withdraw
  IF auth.uid() = OLD.buyer_id AND NEW.status = 'withdrawn' THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  -- Seller may ONLY accept or reject
  IF auth.uid() = OLD.seller_id AND NEW.status IN ('accepted','rejected') THEN
    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized offer status transition';
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_offer_transition ON public.offers;
CREATE TRIGGER trg_enforce_offer_transition
  BEFORE UPDATE ON public.offers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_offer_transition();

-- ------------------------------------------------------------
-- 7. MESSAGES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('buyer','seller','system')),
  text text,
  offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL,
  client_temp_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_conv ON public.messages(conversation_id, created_at ASC);

-- Update parent conversation summary on new message
CREATE OR REPLACE FUNCTION public.update_conversation_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  preview text;
BEGIN
  IF NEW.offer_id IS NOT NULL THEN
    SELECT 'Offer: ₹' || amount::text INTO preview FROM public.offers WHERE id = NEW.offer_id;
  ELSE
    preview := COALESCE(NULLIF(trim(NEW.text), ''), 'Message');
  END IF;

  UPDATE public.conversations
  SET
    last_message_text = preview,
    last_message_at = NEW.created_at,
    buyer_unread = CASE WHEN NEW.sender_role = 'seller' THEN buyer_unread + 1 ELSE buyer_unread END,
    seller_unread = CASE WHEN NEW.sender_role = 'buyer' THEN seller_unread + 1 ELSE seller_unread END
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_msg_update_conv ON public.messages;
CREATE TRIGGER trg_msg_update_conv
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_conversation_on_message();

-- ------------------------------------------------------------
-- 8. PAYMENT INTENTS (server-side Razorpay orders — NO card/UPI data)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL,
  address_snapshot jsonb NOT NULL,
  item_price integer NOT NULL CHECK (item_price > 0),
  shipping_fee integer NOT NULL DEFAULT 49,
  protection_fee integer NOT NULL DEFAULT 25,
  total_amount integer NOT NULL CHECK (total_amount > 0),
  razorpay_order_id text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','paid','failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- 9. ORDERS (created ONLY by verified payment Edge Function)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  offer_id uuid REFERENCES public.offers(id) ON DELETE SET NULL,
  address_snapshot jsonb NOT NULL,
  item_price integer NOT NULL CHECK (item_price > 0),
  shipping_fee integer NOT NULL DEFAULT 49,
  protection_fee integer NOT NULL DEFAULT 25,
  total_amount integer NOT NULL CHECK (total_amount > 0),
  payment_provider text NOT NULL DEFAULT 'demo_builtin',
  payment_id text,
  razorpay_order_id text,
  razorpay_payment_id text,
  payment_method_label text NOT NULL DEFAULT 'Demo Payment',
  payment_status text NOT NULL DEFAULT 'held_in_escrow_demo'
    CHECK (payment_status IN ('pending','held_in_escrow_demo','released_demo','failed','refunded_demo')),
  stage text NOT NULL DEFAULT 'Confirmed'
    CHECK (stage IN ('Confirmed','Packed','Shipped','Out for delivery','Delivered')),
  stage_timestamps jsonb NOT NULL DEFAULT '{}'::jsonb,
  courier_name text NOT NULL DEFAULT 'Delhivery Express',
  tracking_id text NOT NULL DEFAULT '',
  estimated_delivery text NOT NULL DEFAULT '',
  buyer_confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer ON public.orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON public.orders(seller_id, created_at DESC);

-- RPC: Seller advances order stage strictly in order
CREATE OR REPLACE FUNCTION public.seller_advance_order_stage(p_order_id uuid, p_next_stage text)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.orders;
  v_stages text[] := ARRAY['Confirmed','Packed','Shipped','Out for delivery','Delivered'];
  v_curr_idx int;
  v_next_idx int;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_order.seller_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the seller can update shipping stages';
  END IF;

  v_curr_idx := array_position(v_stages, v_order.stage);
  v_next_idx := array_position(v_stages, p_next_stage);

  IF v_next_idx IS NULL OR v_next_idx <> v_curr_idx + 1 THEN
    RAISE EXCEPTION 'Invalid stage transition from % to %', v_order.stage, p_next_stage;
  END IF;

  -- Seller cannot force escrow release; buyer confirms delivery
  UPDATE public.orders
  SET
    stage = p_next_stage,
    stage_timestamps = v_order.stage_timestamps || jsonb_build_object(p_next_stage, to_char(now() AT TIME ZONE 'Asia/Kolkata', 'DD Mon, HH12:MI AM')),
    updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- RPC: Buyer confirms delivery and releases demo escrow
CREATE OR REPLACE FUNCTION public.buyer_confirm_delivery(p_order_id uuid)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_order public.orders;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_order.buyer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the buyer can confirm delivery';
  END IF;
  IF v_order.stage NOT IN ('Out for delivery', 'Delivered') THEN
    RAISE EXCEPTION 'Order must be out for delivery before confirming receipt';
  END IF;

  UPDATE public.orders
  SET
    stage = 'Delivered',
    payment_status = 'released_demo',
    buyer_confirmed_at = now(),
    stage_timestamps = v_order.stage_timestamps || jsonb_build_object('Delivered', to_char(now() AT TIME ZONE 'Asia/Kolkata', 'DD Mon, HH12:MI AM')),
    updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- RPC: Mark conversation read for current participant
CREATE OR REPLACE FUNCTION public.mark_conversation_read(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET
    buyer_unread = CASE WHEN buyer_id = auth.uid() THEN 0 ELSE buyer_unread END,
    seller_unread = CASE WHEN seller_id = auth.uid() THEN 0 ELSE seller_unread END
  WHERE id = p_conversation_id AND (buyer_id = auth.uid() OR seller_id = auth.uid());
END;
$$;

-- ============================================================
-- ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Products
DROP POLICY IF EXISTS "products_select_all" ON public.products;
CREATE POLICY "products_select_all" ON public.products FOR SELECT USING (true);
DROP POLICY IF EXISTS "products_insert_own" ON public.products;
CREATE POLICY "products_insert_own" ON public.products FOR INSERT WITH CHECK (auth.uid() = seller_id AND status = 'available');
DROP POLICY IF EXISTS "products_update_own" ON public.products;
CREATE POLICY "products_update_own" ON public.products FOR UPDATE USING (auth.uid() = seller_id) WITH CHECK (auth.uid() = seller_id);
DROP POLICY IF EXISTS "products_delete_own" ON public.products;
CREATE POLICY "products_delete_own" ON public.products FOR DELETE USING (auth.uid() = seller_id AND status = 'available');

-- Wishlists
DROP POLICY IF EXISTS "wishlists_own_select" ON public.wishlists;
CREATE POLICY "wishlists_own_select" ON public.wishlists FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "wishlists_own_insert" ON public.wishlists;
CREATE POLICY "wishlists_own_insert" ON public.wishlists FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "wishlists_own_delete" ON public.wishlists;
CREATE POLICY "wishlists_own_delete" ON public.wishlists FOR DELETE USING (auth.uid() = user_id);

-- Addresses
DROP POLICY IF EXISTS "addresses_own_all" ON public.addresses;
CREATE POLICY "addresses_own_all" ON public.addresses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Conversations
DROP POLICY IF EXISTS "conversations_participant_select" ON public.conversations;
CREATE POLICY "conversations_participant_select" ON public.conversations FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);
DROP POLICY IF EXISTS "conversations_buyer_insert" ON public.conversations;
CREATE POLICY "conversations_buyer_insert" ON public.conversations FOR INSERT WITH CHECK (auth.uid() = buyer_id AND buyer_id <> seller_id);
DROP POLICY IF EXISTS "conversations_participant_update" ON public.conversations;
CREATE POLICY "conversations_participant_update" ON public.conversations FOR UPDATE USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- Offers
DROP POLICY IF EXISTS "offers_participant_select" ON public.offers;
CREATE POLICY "offers_participant_select" ON public.offers FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);
DROP POLICY IF EXISTS "offers_buyer_insert" ON public.offers;
CREATE POLICY "offers_buyer_insert" ON public.offers FOR INSERT WITH CHECK (auth.uid() = buyer_id AND buyer_id <> seller_id AND status = 'pending');
DROP POLICY IF EXISTS "offers_participant_update" ON public.offers;
CREATE POLICY "offers_participant_update" ON public.offers FOR UPDATE USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- Messages
DROP POLICY IF EXISTS "messages_participant_select" ON public.messages;
CREATE POLICY "messages_participant_select" ON public.messages FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND (c.buyer_id = auth.uid() OR c.seller_id = auth.uid())
  )
);
DROP POLICY IF EXISTS "messages_participant_insert" ON public.messages;
CREATE POLICY "messages_participant_insert" ON public.messages FOR INSERT WITH CHECK (
  sender_id = auth.uid() AND
  EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND (
      (c.buyer_id = auth.uid() AND sender_role = 'buyer') OR
      (c.seller_id = auth.uid() AND sender_role = 'seller')
    )
  )
);

-- Payment intents (read own only; writes by service role edge functions)
DROP POLICY IF EXISTS "payment_intents_own_select" ON public.payment_intents;
CREATE POLICY "payment_intents_own_select" ON public.payment_intents FOR SELECT USING (auth.uid() = user_id);

-- Orders (read participant only; writes by service role edge functions & RPCs)
DROP POLICY IF EXISTS "orders_participant_select" ON public.orders;
CREATE POLICY "orders_participant_select" ON public.orders FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- ============================================================
-- REALTIME PUBLICATION
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.offers;
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.products;

-- ============================================================
-- STORAGE BUCKET (product-images)
-- ============================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/jpeg','image/png','image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "product_images_public_read" ON storage.objects;
CREATE POLICY "product_images_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "product_images_auth_upload" ON storage.objects;
CREATE POLICY "product_images_auth_upload" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'product-images' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "product_images_own_delete" ON storage.objects;
CREATE POLICY "product_images_own_delete" ON storage.objects FOR DELETE USING (
  bucket_id = 'product-images' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text
);

-- ============================================================
-- EXPLICIT DATA API GRANTS (Least Privilege)
-- RLS remains enabled on every table above.
--   - anon: public storefront browsing only (profiles + products)
--   - authenticated: only the tables/operations/RPCs used by the app
--   - service_role: full access for Edge Functions & admin scripts
-- ============================================================

-- Schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Reset default privileges on all app tables
REVOKE ALL ON TABLE
  public.profiles,
  public.products,
  public.wishlists,
  public.addresses,
  public.conversations,
  public.offers,
  public.messages,
  public.payment_intents,
  public.orders
FROM PUBLIC, anon, authenticated;

-- 1. public.profiles (public seller info; no email column stored here)
GRANT SELECT ON TABLE public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;

-- 2. public.products (public catalog browsing; own listing CRUD via RLS)
GRANT SELECT ON TABLE public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

-- 3. public.wishlists (signed-in user's own saved items via RLS)
GRANT SELECT, INSERT, DELETE ON TABLE public.wishlists TO authenticated;

-- 4. public.addresses (signed-in user's own shipping addresses via RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.addresses TO authenticated;

-- 5. public.conversations (buyer/seller participants via RLS; no client delete)
GRANT SELECT, INSERT, UPDATE ON TABLE public.conversations TO authenticated;

-- 6. public.offers (buyer insert; strict status transitions via trigger + RLS)
GRANT SELECT, INSERT, UPDATE ON TABLE public.offers TO authenticated;

-- 7. public.messages (participant read/send via RLS; immutable, no update/delete)
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;

-- 8. public.payment_intents (read own only; writes exclusively via Edge Functions)
GRANT SELECT ON TABLE public.payment_intents TO authenticated;

-- 9. public.orders (read participant only; writes via Edge Functions & RPCs)
GRANT SELECT ON TABLE public.orders TO authenticated;

-- Full table & sequence access for service_role (Edge Functions / seed scripts)
GRANT ALL PRIVILEGES ON TABLE
  public.profiles,
  public.products,
  public.wishlists,
  public.addresses,
  public.conversations,
  public.offers,
  public.messages,
  public.payment_intents,
  public.orders
TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Trigger functions: not callable directly via the Data API
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_product_likes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_offer_transition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_conversation_on_message() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_product_likes() TO service_role;
GRANT EXECUTE ON FUNCTION public.enforce_offer_transition() TO service_role;
GRANT EXECUTE ON FUNCTION public.update_conversation_on_message() TO service_role;

-- Client RPCs: callable only by signed-in users (and service_role)
REVOKE ALL ON FUNCTION public.seller_advance_order_stage(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buyer_confirm_delivery(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.seller_advance_order_stage(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.buyer_confirm_delivery(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated, service_role;
