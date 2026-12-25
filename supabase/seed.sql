-- ============================================================
-- ReWear Marketplace — Seed Data (6 Users, 24 Unique Products,
-- Initial Addresses, Conversations, Offers & Demo Order)
--
-- IMPORTANT: First run `node scripts/seed-demo-users.mjs` OR
-- create the 6 auth users with the deterministic UUIDs below,
-- THEN run this SQL in Supabase SQL Editor.
-- (See README.md for step-by-step instructions.)
-- ============================================================

-- Deterministic demo user IDs
-- Ananya (Buyer):  11111111-1111-4111-8111-111111111101 (ananya@rewear.demo)
-- Riya (Seller):   11111111-1111-4111-8111-111111111102 (riya@rewear.demo)   [MANUAL replies]
-- Meera (Seller):  11111111-1111-4111-8111-111111111103 (meera@rewear.demo)  [AUTO replies]
-- Kabir (Seller):  11111111-1111-4111-8111-111111111104 (kabir@rewear.demo)  [AUTO replies]
-- Tara (Seller):   11111111-1111-4111-8111-111111111105 (tara@rewear.demo)   [AUTO replies]
-- Aarav (Seller):  11111111-1111-4111-8111-111111111106 (aarav@rewear.demo)  [AUTO replies]

INSERT INTO public.profiles (id, full_name, handle, avatar_url, city, verified, rating, review_count, items_sold, reply_time, member_since, is_demo_seller)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Ananya Sharma', '@ananyasharma', 'seed://persona-ananya.jpg', 'Bengaluru', false, 0.0, 0, 0, '~20 mins', 'Feb 2025', false),
  ('11111111-1111-4111-8111-111111111102', 'Riya Mehta', '@riyacloset', 'seed://persona-riya.jpg', 'Bengaluru', true, 4.8, 19, 23, '~15 mins', 'Mar 2024', false),
  ('11111111-1111-4111-8111-111111111103', 'Meera Iyer', '@meeraedits', 'seed://persona-riya.jpg', 'Pune', true, 4.9, 31, 42, '~10 mins', 'Nov 2023', true),
  ('11111111-1111-4111-8111-111111111104', 'Kabir Nair', '@kabirthrifts', 'seed://persona-ananya.jpg', 'Mumbai', true, 4.7, 14, 18, '~25 mins', 'Jul 2024', true),
  ('11111111-1111-4111-8111-111111111105', 'Tara Verma', '@tarastyle', 'seed://persona-ananya.jpg', 'Delhi', false, 4.5, 6, 7, '~1 hour', 'Jan 2025', true),
  ('11111111-1111-4111-8111-111111111106', 'Aarav Kapoor', '@aaravarchive', 'seed://persona-riya.jpg', 'Hyderabad', true, 4.8, 22, 29, '~12 mins', 'May 2024', true)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  handle = EXCLUDED.handle,
  avatar_url = EXCLUDED.avatar_url,
  city = EXCLUDED.city,
  verified = EXCLUDED.verified,
  rating = EXCLUDED.rating,
  review_count = EXCLUDED.review_count,
  items_sold = EXCLUDED.items_sold,
  reply_time = EXCLUDED.reply_time,
  member_since = EXCLUDED.member_since,
  is_demo_seller = EXCLUDED.is_demo_seller;

-- Default shipping address for Ananya
INSERT INTO public.addresses (id, user_id, label, recipient_name, phone, line1, line2, city, state, pincode, is_default)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'Hostel', 'Ananya Sharma', '+91 98765 43210', 'Hostel Block C, Room 204', '100 Feet Road, Indiranagar', 'Bengaluru', 'Karnataka', '560038', true),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101', 'Home', 'Ananya Sharma', '+91 98765 43210', 'Flat 4B, Palm Grove Residency', 'Koramangala 4th Block', 'Bengaluru', 'Karnataka', '560034', false)
ON CONFLICT (id) DO NOTHING;

-- 24 UNIQUE PRODUCTS (4 per category: jackets, shoes, bags, dresses, tops, shades)
-- Every product has its own unique primary photo.
INSERT INTO public.products (
  id, slug, seller_id, brand, name, category, size, price, original_price,
  condition, condition_meaning, flaws, images, image_labels,
  description, measurements, fabric, color, shipping_days, shipping_fee, protection_fee,
  is_featured, is_recommended, status, created_at
)
VALUES
-- ==================== JACKETS (4) ====================
(
  '33333333-3333-4333-8333-333333330001', 'levis-jacket', '11111111-1111-4111-8111-111111111102',
  'Levi''s', 'Vintage Denim Trucker Jacket', 'jackets', 'M', 1200, 3999,
  'Like New', 'Worn twice, crisp seams, no fading',
  '[{"area":"Overall check","note":"Zero stains, tears, or loose buttons. Collar and cuffs are crisp and spotless.","severity":"None","photo":"seed://levis-detail.jpg"}]'::jsonb,
  ARRAY['seed://levis-front.jpg','seed://levis-back.jpg','seed://levis-detail.jpg'],
  ARRAY['Front View','Back View','Label & Detail'],
  'Classic medium-wash cotton denim trucker jacket with brass snap buttons and dual chest flap pockets. Purchased last winter, worn only twice for college trips.',
  'Chest 40" · Length 24" · Sleeve 23.5"', '100% Cotton Denim', 'Medium Indigo Wash',
  '2-4 business days', 49, 25, true, true, 'available', now() - interval '2 hours'
),
(
  '33333333-3333-4333-8333-333333330002', 'jacket-bomber', '11111111-1111-4111-8111-111111111104',
  'Zara', 'Olive Quilted Bomber Jacket', 'jackets', 'L', 1350, 4590,
  'Good', 'Gently worn, clean zip and soft ribbing',
  '[{"area":"Left cuff rib","note":"Very light fuzzing along inner wrist edge, unnoticeable when worn.","severity":"Minor","photo":"seed://jacket-bomber.jpg"}]'::jsonb,
  ARRAY['seed://jacket-bomber.jpg'],
  ARRAY['Front View'],
  'Lightweight quilted nylon bomber in muted olive green with matte silver zipper and warm satin lining. Great for breezy campus evenings and travel.',
  'Chest 44" · Length 26" · Sleeve 24.5"', '100% Recycled Nylon', 'Olive Green',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '9 hours'
),
(
  '33333333-3333-4333-8333-333333330003', 'jacket-leather', '11111111-1111-4111-8111-111111111103',
  'Mango', 'Black Faux Leather Biker Jacket', 'jackets', 'S', 1890, 5990,
  'Good', 'Supple finish, zero peeling, light crease',
  '[{"area":"Elbow crease","note":"Normal soft folding crease along inner arms from light wear.","severity":"Minor","photo":"seed://jacket-leather.jpg"}]'::jsonb,
  ARRAY['seed://jacket-leather.jpg'],
  ARRAY['Front View'],
  'Structured black moto jacket with asymmetrical silver zip, notched lapel collar, and zippered pockets. Worn to three concerts and stored on a wide hanger.',
  'Chest 36" · Length 21.5" · Sleeve 22.5"', 'PU Faux Leather, Viscose Lining', 'Matte Black',
  '3-5 business days', 49, 25, true, false, 'available', now() - interval '1 day'
),
(
  '33333333-3333-4333-8333-333333330004', 'jacket-puffer', '11111111-1111-4111-8111-111111111106',
  'Uniqlo', 'Cream Cropped Puffer Jacket', 'jackets', 'M', 1650, 4990,
  'Like New', 'Fluffy down fill, spotless outer shell',
  '[{"area":"Overall check","note":"Clean stand collar, intact baffles, smooth matte zipper.","severity":"None","photo":"seed://jacket-puffer.jpg"}]'::jsonb,
  ARRAY['seed://jacket-puffer.jpg'],
  ARRAY['Front View'],
  'Featherlight cropped puffer jacket in soft cream off-white with stand collar. Packs easily into a tote bag for winter trips and hill-station weekends.',
  'Chest 41" · Length 22" · Sleeve 23"', 'Nylon Shell, Poly-Down Fill', 'Cream Off-White',
  '2-4 business days', 49, 25, false, false, 'available', now() - interval '1 day 6 hours'
),

-- ==================== SHOES (4) ====================
(
  '33333333-3333-4333-8333-333333330005', 'white-sneakers', '11111111-1111-4111-8111-111111111103',
  'Adidas', 'Clean Court Low-Top Sneakers', 'shoes', 'UK 6', 1450, 4299,
  'Good', 'Gently worn, faint crease on heel',
  '[{"area":"Right heel outer side","note":"Tiny hairline leather crease and light surface scuff — barely visible while worn.","severity":"Minor","photo":"seed://sneaker-flaw.jpg"}]'::jsonb,
  ARRAY['seed://sneakers.jpg','seed://sneaker-flaw.jpg'],
  ARRAY['Side Profile','Flaw Close-Up'],
  'Minimal everyday white leather sneakers with cream rubber outsole. Deep-cleaned and sanitized before listing. Comes with fresh cotton laces.',
  'UK 6 · EU 39 · Insole 24.5 cm', 'Smooth Leather Upper', 'Chalk White / Cream',
  '3-5 business days', 49, 25, true, true, 'available', now() - interval '5 hours'
),
(
  '33333333-3333-4333-8333-333333330006', 'shoes-chelsea', '11111111-1111-4111-8111-111111111104',
  'Marks & Spencer', 'Tan Suede Chelsea Boots', 'shoes', 'UK 7', 1790, 4999,
  'Good', 'Soft suede, firm elastic sides, clean sole',
  '[{"area":"Toe box suede","note":"Subtle natural brushing mark on left toe cap typical of suede.","severity":"Minor","photo":"seed://shoes-chelsea.jpg"}]'::jsonb,
  ARRAY['seed://shoes-chelsea.jpg'],
  ARRAY['Three-Quarter View'],
  'Versatile ankle-height Chelsea boots in warm tan suede with dark brown elastic gussets and low stacked heel. Pairs cleanly with denim or midi dresses.',
  'UK 7 · EU 40.5 · Heel 2.5 cm', 'Brushed Suede Upper', 'Warm Tan',
  '3-5 business days', 49, 25, false, true, 'available', now() - interval '14 hours'
),
(
  '33333333-3333-4333-8333-333333330007', 'shoes-running', '11111111-1111-4111-8111-111111111106',
  'Nike', 'Pastel Grey Air Runner Sneakers', 'shoes', 'UK 8', 1550, 5495,
  'Used', 'Visibly worn midsole, plenty of tread left',
  '[{"area":"Midsole edge","note":"Light yellowing and minor scuff on outer heel foam from regular campus walks.","severity":"Visible","photo":"seed://shoes-running.jpg"}]'::jsonb,
  ARRAY['seed://shoes-running.jpg'],
  ARRAY['Side Profile'],
  'Breathable mesh running sneakers with plush cushioned sole in cool pastel grey and white. Washed and deodorized; priced honestly for everyday wear.',
  'UK 8 · EU 42.5 · Insole 27 cm', 'Engineered Mesh & Foam', 'Pastel Grey / White',
  '3-5 business days', 49, 25, false, false, 'available', now() - interval '2 days'
),
(
  '33333333-3333-4333-8333-333333330008', 'shoes-loafers', '11111111-1111-4111-8111-111111111102',
  'Steve Madden', 'Black Chunky Penny Loafers', 'shoes', 'UK 5', 1950, 5999,
  'Like New', 'Worn once indoors, crisp glossy leather',
  '[{"area":"Overall check","note":"Clean tread, zero scuffs on vamp, insoles look untouched.","severity":"None","photo":"seed://shoes-loafers.jpg"}]'::jsonb,
  ARRAY['seed://shoes-loafers.jpg'],
  ARRAY['Three-Quarter View'],
  'Sleek black leather chunky penny loafers with subtle lug rubber sole. Worn once for an office presentation; slightly snug for my size.',
  'UK 5 · EU 38 · Platform 3.5 cm', 'Polished Leather Upper', 'Jet Black',
  '2-4 business days', 49, 25, true, false, 'available', now() - interval '8 hours'
),

-- ==================== BAGS (4) ====================
(
  '33333333-3333-4333-8333-333333330009', 'beige-tote', '11111111-1111-4111-8111-111111111103',
  'Charles & Keith', 'Structured Pebbled Tote Bag', 'bags', 'One Size', 1650, 4999,
  'Good', 'Clean interior, light clasp hairline wear',
  '[{"area":"Front clasp hardware","note":"Tiny hairline scratches on gold clasp only visible up close. Corners are clean.","severity":"Minor","photo":"seed://tote-bag.jpg"}]'::jsonb,
  ARRAY['seed://tote-bag.jpg'],
  ARRAY['Front View'],
  'Minimal warm beige crossbody tote fits a 13" iPad, water bottle, and pouch effortlessly. Includes detachable strap and original dust bag.',
  'W 29 cm × H 22 cm × D 11 cm', 'Pebbled Vegan Leather', 'Warm Sand Beige',
  '2-4 business days', 49, 25, true, true, 'available', now() - interval '3 hours'
),
(
  '33333333-3333-4333-8333-333333330010', 'bag-crossbody', '11111111-1111-4111-8111-111111111102',
  'Fossil', 'Cognac Leather Saddle Crossbody', 'bags', 'One Size', 2100, 6995,
  'Like New', 'Supple genuine leather, spotless cotton lining',
  '[{"area":"Overall check","note":"Rich even patina, magnetic flap snaps cleanly, strap holes crisp.","severity":"None","photo":"seed://bag-crossbody.jpg"}]'::jsonb,
  ARRAY['seed://bag-crossbody.jpg'],
  ARRAY['Front View'],
  'Rounded saddle-style crossbody in rich cognac brown with brushed brass buckle and adjustable shoulder strap. Fits phone, wallet, keys, and lip balm.',
  'W 22 cm × H 18 cm × D 7 cm', 'Full-Grain Leather', 'Cognac Brown',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '11 hours'
),
(
  '33333333-3333-4333-8333-333333330011', 'bag-backpack', '11111111-1111-4111-8111-111111111104',
  'Herschel', 'Slate Blue Canvas Daypack', 'bags', 'One Size', 1150, 3800,
  'Used', 'Soft faded canvas, sturdy zippers and straps',
  '[{"area":"Bottom corners","note":"Gentle colour fade on lower edges from daily laptop commutes.","severity":"Visible","photo":"seed://bag-backpack.jpg"}]'::jsonb,
  ARRAY['seed://bag-backpack.jpg'],
  ARRAY['Front View'],
  'Roomy college backpack with padded 15" laptop sleeve, front zip pocket, and magnetic strap buckles. Freshly hand-washed.',
  'W 30 cm × H 44 cm × D 13 cm', 'Heavyweight Cotton Canvas', 'Slate Dusty Blue',
  '3-5 business days', 49, 25, false, false, 'available', now() - interval '2 days 4 hours'
),
(
  '33333333-3333-4333-8333-333333330012', 'bag-shoulder', '11111111-1111-4111-8111-111111111105',
  'Mango', 'Ivory Leather Mini Shoulder Bag', 'bags', 'One Size', 980, 2990,
  'Like New', 'Worn to one brunch, clean inside and out',
  '[{"area":"Overall check","note":"Crisp silver buckles, structured base, spotless interior.","severity":"None","photo":"seed://bag-shoulder.jpg"}]'::jsonb,
  ARRAY['seed://bag-shoulder.jpg'],
  ARRAY['Front View'],
  'Minimal ivory white leather mini shoulder bag with dual silver buckles and slim strap. Effortless brunch and evening essential.',
  'W 22 cm × H 15 cm × D 6 cm', 'Smooth Faux Leather', 'Ivory White',
  '2-4 business days', 49, 25, false, false, 'available', now() - interval '19 hours'
),

-- ==================== DRESSES (4) ====================
(
  '33333333-3333-4333-8333-333333330013', 'floral-dress', '11111111-1111-4111-8111-111111111102',
  'Zara', 'Sky Floral Cotton Midi Dress', 'dresses', 'S', 890, 2890,
  'Like New', 'Worn once, fresh and crisp drape',
  '[{"area":"Overall check","note":"Zipper runs smoothly, lining intact, zero snags or color fade.","severity":"None","photo":"seed://dress.jpg"}]'::jsonb,
  ARRAY['seed://dress.jpg'],
  ARRAY['Front View'],
  'Breezy pastel blue and ivory cotton midi dress with subtle floral print and smocked back for easy comfort. Perfect for brunch or summer outings.',
  'Bust 34" · Waist 28" · Length 45"', '100% Breathable Cotton', 'Powder Blue Floral',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '6 hours'
),
(
  '33333333-3333-4333-8333-333333330014', 'dress-linen', '11111111-1111-4111-8111-111111111103',
  'Fabindia', 'Oatmeal Button-Front Linen Dress', 'dresses', 'M', 990, 2999,
  'Good', 'Naturally soft linen, all wooden buttons intact',
  '[{"area":"Back hem","note":"Minor natural linen slub texture near lower hem — part of weave.","severity":"Minor","photo":"seed://dress-linen.jpg"}]'::jsonb,
  ARRAY['seed://dress-linen.jpg'],
  ARRAY['Front View'],
  'Relaxed button-front midi dress in breathable oatmeal linen with puffed short sleeves and matching waist tie belt. Ideal for warm afternoons.',
  'Bust 37" · Waist 31" · Length 44"', '100% Linen', 'Oatmeal Beige',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '15 hours'
),
(
  '33333333-3333-4333-8333-333333330015', 'dress-black', '11111111-1111-4111-8111-111111111105',
  'H&M', 'Black Checkered Belted Midi Dress', 'dresses', 'XS', 780, 2299,
  'Like New', 'Worn twice, deep black tone with tie belt',
  '[{"area":"Overall check","note":"No pilling, front buttons secure, crisp grid print stitching.","severity":"None","photo":"seed://dress-black.jpg"}]'::jsonb,
  ARRAY['seed://dress-black.jpg'],
  ARRAY['Front View'],
  'Structured black windowpane-check belted button-front midi look with matching waist tie. Polished enough for office days or coffee dates.',
  'Bust 32" · Waist 26" · Length 43"', 'Cotton Blend Twill', 'Charcoal Black Check',
  '2-4 business days', 49, 25, false, false, 'available', now() - interval '1 day 2 hours'
),
(
  '33333333-3333-4333-8333-333333330016', 'dress-wrap', '11111111-1111-4111-8111-111111111103',
  'Vero Moda', 'Crimson Floral Belted Midi Dress', 'dresses', 'L', 720, 2699,
  'Used', 'Light wash softness, tiny snag at belt loop',
  '[{"area":"Belt loop","note":"Minor thread wear on inner woven buckle loop — completely sturdy when worn.","severity":"Visible","photo":"seed://dress-wrap.jpg"}]'::jsonb,
  ARRAY['seed://dress-wrap.jpg'],
  ARRAY['Front View'],
  'Vibrant red floral flare midi dress with wide woven buckle belt and sleeveless wrap bodice. Fun statement pick for festive dinners or outings.',
  'Bust 40" · Waist 34" · Length 46"', 'Lightweight Woven Viscose', 'Crimson Floral',
  '3-5 business days', 49, 25, false, false, 'available', now() - interval '2 days 9 hours'
),

-- ==================== TOPS (4) ====================
(
  '33333333-3333-4333-8333-333333330017', 'pastel-hoodie', '11111111-1111-4111-8111-111111111102',
  'H&M', 'Heavyweight Pastel Blue Hoodie', 'tops', 'L', 699, 1999,
  'Like New', 'Fresh fleece, no pilling or marks',
  '[{"area":"Overall check","note":"Soft brushed interior still fluffy. Drawstrings and ribbed cuffs look brand new.","severity":"None","photo":"seed://hoodie.jpg"}]'::jsonb,
  ARRAY['seed://hoodie.jpg'],
  ARRAY['Front Flat-Lay'],
  'Relaxed oversized pullover hoodie in calming sky blue. Thick 320 GSM cotton-blend fleece, ideal for AC lecture halls and evening rides.',
  'Chest 44" · Length 27" · Drop Shoulder', '80% Cotton, 20% Recycled Poly', 'Dusty Sky Blue',
  '2-4 business days', 49, 25, true, false, 'available', now() - interval '4 hours'
),
(
  '33333333-3333-4333-8333-333333330018', 'top-cardigan', '11111111-1111-4111-8111-111111111103',
  'Uniqlo', 'Sage Knit Crewneck Cardigan', 'tops', 'M', 649, 1990,
  'Good', 'Soft fine knit, all pearl buttons present',
  '[{"area":"Underarm knit","note":"Very subtle softness from two washes; zero holes or stretching.","severity":"Minor","photo":"seed://top-cardigan.jpg"}]'::jsonb,
  ARRAY['seed://top-cardigan.jpg'],
  ARRAY['Front View'],
  'Light sage green fine-knit cotton cardigan with glossy cream pearl buttons. Works buttoned up as a top or draped over summer dresses.',
  'Chest 38" · Length 22.5" · Sleeve 23"', '100% Supima Cotton', 'Sage Green',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '12 hours'
),
(
  '33333333-3333-4333-8333-333333330019', 'top-shirt', '11111111-1111-4111-8111-111111111106',
  'Ralph Lauren', 'Crisp Striped Oxford Shirt', 'tops', 'S', 890, 3290,
  'Good', 'Freshly steamed, crisp collar points',
  '[{"area":"Inside collar fold","note":"Faint softening inside neckband, outer stripes stay bright and crisp.","severity":"Minor","photo":"seed://top-shirt.jpg"}]'::jsonb,
  ARRAY['seed://top-shirt.jpg'],
  ARRAY['Front View'],
  'Classic light blue and white vertically striped Oxford button-down shirt. Slightly relaxed fit for smart-casual college days or internship interviews.',
  'Chest 38" · Length 27" · Sleeve 23.5"', '100% Oxford Cotton', 'Sky Blue Stripe',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '1 day 8 hours'
),
(
  '33333333-3333-4333-8333-333333330020', 'top-sweater', '11111111-1111-4111-8111-111111111105',
  'Mango', 'Cream Ribbed Knit Pullover', 'tops', 'M', 550, 2190,
  'Used', 'Cozy worn-in texture with light pilling',
  '[{"area":"Side torso knit","note":"Light surface bobbles near sleeves — easily removed with a fabric shaver.","severity":"Visible","photo":"seed://top-sweater.jpg"}]'::jsonb,
  ARRAY['seed://top-sweater.jpg'],
  ARRAY['Front View'],
  'Soft warm ivory ribbed-knit crewneck sweater. Super cozy against skin and generously cut for layering over collared shirts.',
  'Chest 41" · Length 24.5" · Sleeve 22.5"', 'Cotton-Acrylic Knit Blend', 'Warm Cream Ivory',
  '3-5 business days', 49, 25, false, false, 'available', now() - interval '3 days'
),

-- ==================== SHADES (4) ====================
(
  '33333333-3333-4333-8333-333333330021', 'tortoise-shades', '11111111-1111-4111-8111-111111111105',
  'Ray-Ban', 'Retro Tortoiseshell Oval Shades', 'shades', 'One Size', 980, 3200,
  'Used', 'Tiny frame nick, clear scratch-free lenses',
  '[{"area":"Left temple arm tip","note":"Small cosmetic nick at arm tip; lenses are clean and scratch-free.","severity":"Visible","photo":"seed://sunglasses.jpg"}]'::jsonb,
  ARRAY['seed://sunglasses.jpg'],
  ARRAY['Front Angle'],
  '90s-inspired tortoiseshell acetate sunglasses with soft amber-brown UV400 lenses. Ships in hard protective shell.',
  'Lens 50mm · Bridge 19mm · Temple 140mm', 'Acetate Frame, UV400 Lenses', 'Warm Tortoiseshell',
  '3-5 business days', 49, 25, false, true, 'available', now() - interval '1 day'
),
(
  '33333333-3333-4333-8333-333333330022', 'shades-aviator', '11111111-1111-4111-8111-111111111104',
  'Ray-Ban', 'Gold Wire Classic Aviators', 'shades', 'One Size', 1390, 4500,
  'Like New', 'Crystal clear lenses, hinges snappy',
  '[{"area":"Overall check","note":"Zero lens scratches, straight temples, includes microfiber pouch.","severity":"None","photo":"seed://shades-aviator.jpg"}]'::jsonb,
  ARRAY['seed://shades-aviator.jpg'],
  ARRAY['Three-Quarter Angle'],
  'Iconic thin gold metal wire aviators with dark green-grey tinted UV400 lenses and adjustable silicone nose pads.',
  'Lens 55mm · Bridge 14mm · Temple 135mm', 'Gold Metal Alloy, Polarized Glass', 'Gold / G-15 Green',
  '2-4 business days', 49, 25, true, false, 'available', now() - interval '7 hours'
),
(
  '33333333-3333-4333-8333-333333330023', 'shades-cateye', '11111111-1111-4111-8111-111111111102',
  'Quay', 'Matte Black Angular Cat-Eye Shades', 'shades', 'One Size', 850, 2800,
  'Good', 'Crisp matte finish, minor case wear',
  '[{"area":"Hinge inner edge","note":"Tiny micro-polish mark near right hinge; lenses completely spotless.","severity":"Minor","photo":"seed://shades-cateye.jpg"}]'::jsonb,
  ARRAY['seed://shades-cateye.jpg'],
  ARRAY['Three-Quarter Angle'],
  'Sharp angular retro cat-eye frames in matte black acetate with dark smoke lenses. Lightweight enough for all-day road trips.',
  'Lens 52mm · Bridge 18mm · Temple 142mm', 'Recycled Acetate, UV400', 'Matte Black',
  '2-4 business days', 49, 25, false, false, 'available', now() - interval '17 hours'
),
(
  '33333333-3333-4333-8333-333333330024', 'shades-round', '11111111-1111-4111-8111-111111111106',
  'Polaroid', 'Champagne Clear Round Shades', 'shades', 'One Size', 740, 2400,
  'Like New', 'Worn twice on vacation, spotless lenses',
  '[{"area":"Overall check","note":"Translucent frame shines cleanly with zero clouding or scratches.","severity":"None","photo":"seed://shades-round.jpg"}]'::jsonb,
  ARRAY['seed://shades-round.jpg'],
  ARRAY['Three-Quarter Angle'],
  'Minimalist translucent champagne-beige round frames paired with warm amber polarized lenses. Includes soft drawstring pouch.',
  'Lens 49mm · Bridge 20mm · Temple 140mm', 'Bio-Acetate, Polarized Lenses', 'Champagne Clear',
  '2-4 business days', 49, 25, false, true, 'available', now() - interval '1 day 12 hours'
)
ON CONFLICT (slug) DO NOTHING;

-- Pre-seed Ananya's wishlist with 2 saved items
INSERT INTO public.wishlists (user_id, product_id)
VALUES
  ('11111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333330001'),
  ('11111111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333330009')
ON CONFLICT (user_id, product_id) DO NOTHING;

-- Pre-seed 2 conversations (1 with Riya for manual reply testing, 1 with Meera showing offer states)
INSERT INTO public.conversations (id, product_id, buyer_id, seller_id, last_message_text, last_message_at, buyer_unread, seller_unread)
VALUES
  ('44444444-4444-4444-8444-444444440001', '33333333-3333-4333-8333-333333330001', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111102', 'Open to a reasonable offer if you pick it up this week.', now() - interval '1 hour', 1, 0),
  ('44444444-4444-4444-8444-444444440002', '33333333-3333-4333-8333-333333330005', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111103', 'Offer: ₹1300', now() - interval '1 day', 0, 0)
ON CONFLICT (id) DO NOTHING;

-- Pre-seed offers for Meera conversation
INSERT INTO public.offers (id, conversation_id, product_id, buyer_id, seller_id, amount, original_price, note, status, created_at)
VALUES
  ('55555555-5555-4555-8555-555555550001', '44444444-4444-4444-8444-444444440002', '33333333-3333-4333-8333-333333330005', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111103', 1100, 1450, 'Ready to pay today via UPI', 'rejected', now() - interval '1 day 2 hours'),
  ('55555555-5555-4555-8555-555555550002', '44444444-4444-4444-8444-444444440002', '33333333-3333-4333-8333-333333330005', '11111111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111103', 1300, 1450, 'Deal at ₹1,300 — thanks Meera', 'accepted', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

-- Pre-seed messages (zero emojis)
INSERT INTO public.messages (id, conversation_id, sender_id, sender_role, text, offer_id, created_at)
VALUES
  ('66666666-6666-4666-8666-666666660001', '44444444-4444-4444-8444-444444440001', NULL, 'system', 'Buyer protection (Demo Escrow) applies when you pay inside ReWear. Funds are held until you confirm delivery.', NULL, now() - interval '1 hour 10 minutes'),
  ('66666666-6666-4666-8666-666666660002', '44444444-4444-4444-8444-444444440001', '11111111-1111-4111-8111-111111111101', 'buyer', 'Hi Riya, is the Levi''s jacket still available? Does it fit relaxed on a size S?', NULL, now() - interval '1 hour 6 minutes'),
  ('66666666-6666-4666-8666-666666660003', '44444444-4444-4444-8444-444444440001', '11111111-1111-4111-8111-111111111102', 'seller', 'Yes, still available. It gives an easy boxy fit over tees and hoodies if you usually wear S.', NULL, now() - interval '1 hour 3 minutes'),
  ('66666666-6666-4666-8666-666666660004', '44444444-4444-4444-8444-444444440001', '11111111-1111-4111-8111-111111111102', 'seller', 'Open to a reasonable offer if you pick it up this week.', NULL, now() - interval '1 hour'),

  ('66666666-6666-4666-8666-666666660005', '44444444-4444-4444-8444-444444440002', '11111111-1111-4111-8111-111111111101', 'buyer', 'Thanks for the close-up photo of the heel crease. Would you consider an offer?', NULL, now() - interval '1 day 3 hours'),
  ('66666666-6666-4666-8666-666666660006', '44444444-4444-4444-8444-444444440002', '11111111-1111-4111-8111-111111111101', 'buyer', NULL, '55555555-5555-4555-8555-555555550001', now() - interval '1 day 2 hours'),
  ('66666666-6666-4666-8666-666666660007', '44444444-4444-4444-8444-444444440002', '11111111-1111-4111-8111-111111111103', 'seller', 'I had them professionally cleaned, so ₹1,100 is a bit low. Happy to do ₹1,300 though.', NULL, now() - interval '1 day 1 hour'),
  ('66666666-6666-4666-8666-666666660008', '44444444-4444-4444-8444-444444440002', '11111111-1111-4111-8111-111111111101', 'buyer', NULL, '55555555-5555-4555-8555-555555550002', now() - interval '1 day')
ON CONFLICT (id) DO NOTHING;

-- Pre-seed 1 active order between Ananya (buyer) and Riya (seller) on floral-dress?
-- Wait: leave floral-dress available so all 24 items are browsable & buyable!
-- Seed a separate historical shipped order referencing pastel-hoodie OR keep it clearly tracked.
-- Even better: add a 1-time seeded order for Riya & Ananya on `top-cardigan`? No, keep all 24 purchasable
-- OR seed 1 order on `floral-dress` marked 'Shipped' so Order Tracking immediately has a rich example!
-- Let's keep all 24 available and mark 1 separate historical item? Actually marking a 25th seed order
-- would make `floral-dress` still available if not marked sold — better: add a realistic 25th
-- archived/sold listing for the demo shipped order so ALL 24 catalog items stay purchasable!
INSERT INTO public.products (
  id, slug, seller_id, brand, name, category, size, price, original_price,
  condition, condition_meaning, flaws, images, image_labels,
  description, measurements, fabric, color, shipping_days, shipping_fee, protection_fee,
  is_featured, is_recommended, status, created_at
)
VALUES (
  '33333333-3333-4333-8333-333333330025', 'levis-jacket-archived-order', '11111111-1111-4111-8111-111111111102',
  'Levi''s', 'Classic Indigo Trucker Jacket (Shipped Demo)', 'jackets', 'M', 1200, 3999,
  'Like New', 'Worn twice, crisp seams, no fading',
  '[{"area":"Overall check","note":"Spotless collar and cuffs.","severity":"None","photo":"seed://levis-detail.jpg"}]'::jsonb,
  ARRAY['seed://levis-front.jpg','seed://levis-back.jpg'],
  ARRAY['Front View','Back View'],
  'Previously purchased Levi''s trucker jacket used to demonstrate active order tracking.',
  'Chest 40" · Length 24"', '100% Cotton Denim', 'Medium Indigo',
  '2-4 business days', 49, 25, false, false, 'sold', now() - interval '4 days'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.orders (
  id, order_number, product_id, buyer_id, seller_id, address_snapshot,
  item_price, shipping_fee, protection_fee, total_amount,
  payment_provider, razorpay_order_id, razorpay_payment_id, payment_method_label,
  payment_status, stage, stage_timestamps, courier_name, tracking_id, estimated_delivery, created_at
)
VALUES (
  '77777777-7777-4777-8777-777777770001',
  'RW-2026-4821',
  '33333333-3333-4333-8333-333333330025',
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-111111111102',
  '{"label":"Hostel","recipient_name":"Ananya Sharma","phone":"+91 98765 43210","line1":"Hostel Block C, Room 204","line2":"100 Feet Road, Indiranagar","city":"Bengaluru","state":"Karnataka","pincode":"560038"}'::jsonb,
  1200, 49, 25, 1274,
  'razorpay_test', 'order_seed_4821', 'pay_seed_4821test', 'Razorpay Test Checkout',
  'held_in_escrow_demo', 'Shipped',
  '{"Confirmed":"23 Dec, 02:24 PM","Packed":"23 Dec, 06:10 PM","Shipped":"24 Dec, 09:42 AM"}'::jsonb,
  'Delhivery Express', 'DLV884920174IN', 'Est. 3 business days', now() - interval '1 day'
)
ON CONFLICT (id) DO NOTHING;
