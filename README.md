# ReWear — Pre-Owned Fashion Marketplace (React Native + Expo)

A C2C mobile marketplace for buying and selling pre-owned clothes, shoes, bags, dresses, tops, and shades. Built with **React Native, Expo SDK 58, TypeScript, Supabase (new Publishable & Secret API keys), and a built-in Demo Payment flow** (no Razorpay account needed — works in Expo Go and Android APK, light and dark mode).

---

## Features Implemented

- **Soft Pastel Blue Design System** with full **Light / Dark / System** theming (default `System`, live switch inside **Profile**, persisted via `AsyncStorage`, zero launch flash via `SplashScreen` gating).
- **Fonts**: `Bricolage Grotesque` headings + `Figtree` body, `Lucide` icons (zero emojis), `16px` cards, `12px` inputs, pill chips, `8px` spacing grid, minimum `12px` text, WCAG AA contrast (`#1F2A44` text on every pastel fill).
- **Signature Condition Swing Tag**: `Like New` (mint), `Good` (lavender), `Used` (butter) with words + icons + one-line meaning + flaw disclosure + close-up photos. Compact on cards, full on details, selectable in Sell.
- **Screens**:
  - Bottom tabs: **Home, Saved, Sell, Chats, Orders**
  - Stack screens: **Login / Sign up, Listing, Product Details, Chat Detail** (tab bar hidden, keyboard-safe composer), **Checkout, Demo Payment, Order Tracking, Profile, Saved Addresses**.
- **24 Unique Pre-Owned Products** (4 each in Jackets, Shoes, Bags, Dresses, Tops, Shades), each with its own unique bundled studio photograph in `assets/seed/`.
- **Real Supabase Backend (New API Keys)**: Email Auth + Demo Login buttons (`Try as buyer` Ananya / `Try as seller` Riya), PostgreSQL with **Row Level Security (RLS)** on every table, explicit least-privilege `GRANT` statements, Storage bucket `product-images`, Realtime chat/offers/orders/products, and 2 Edge Functions reading `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS`.
- **Negotiation & Offers**: Offer cards (`pending`, `accepted`, `rejected`, `withdrawn`, `completed`). Buyer sees **Waiting for seller** and **Withdraw**; only seller sees **Accept** and **Reject**. Demo sellers (Meera, Kabir, Tara, Aarav) auto-reply and respond to offers within ~1 second; **Riya Mehta** replies manually.
- **Built-in Demo Payment (No Real Money, No External Gateway)**:
  - Prominent banner on every step: **"Demo payment - no real money"**.
  - **UPI**: pure-SVG QR code encoding only plain demo text (never a `upi://` link) + amount + 5-minute countdown + locked `demo@rewear` UPI ID option.
  - **Card**: locked, prefilled form (`4111 1111 1111 1111`, `Demo User`, `12/30`, `123`) followed by locked prefilled OTP (`123456`).
  - **Netbanking**: fictional banks (`Demo Bank A`, `Demo Bank B`, `Demo Bank C`) with a confirm screen and no login/password fields.
  - Each method ends with **Pay successfully** and **Fail payment**, shows a processing animation, and routes to a receipt screen (**Payment ID, Amount, Method, Date, Track order**) or failure screen (**Try again**).
  - Server-side Edge Function (`process-demo-payment`) calculates `item + ₹49 shipping + ₹25 protection`, generates the payment ID, marks the item sold atomically, and creates the order in **Demo Escrow**.

---

## Required Environment Variables & Secrets

### 1. Client `.env` (copy `.env.example` → `.env`)

Never commit `.env` (it is already in `.gitignore`). Only public keys belong here:

| Key | Where to get it |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Project Settings → API → Project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase Dashboard → Project Settings → API Keys → Publishable key (`sb_publishable_...`) |
| `EXPO_PUBLIC_DEMO_BUYER_EMAIL` | Default: `ananya@rewear.demo` |
| `EXPO_PUBLIC_DEMO_BUYER_PASSWORD` | Default: `ReWearDemo2026!` |
| `EXPO_PUBLIC_DEMO_SELLER_EMAIL` | Default: `riya@rewear.demo` |
| `EXPO_PUBLIC_DEMO_SELLER_PASSWORD` | Default: `ReWearDemo2026!` |

### 2. Local Seed Scripts (run on your computer — never commit!)

| Key | Purpose |
| --- | --- |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_SECRET_KEY` | Supabase Dashboard → Project Settings → API Keys → Secret key (`sb_secret_...`). Sent in the `apikey` header only (never `Authorization: Bearer`). |

### 3. Supabase Edge Function Runtime Variables

No custom third-party payment secrets are needed. Supabase automatically injects:
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEYS` (JSON map, e.g. `{"default":"sb_publishable_..."}`)
- `SUPABASE_SECRET_KEYS` (JSON map, e.g. `{"default":"sb_secret_..."}`)

Both Edge Functions parse these maps via `supabase/functions/_shared/supabase.ts` and validate logged-in users directly with `auth.getUser(jwt)` using the `Authorization: Bearer <user-jwt>` header. [`supabase/config.toml`](./supabase/config.toml) sets `verify_jwt = false` so gateway JWT checks never block logged-in users using the new publishable keys and asymmetric signing keys (`ES256`/`RS256`).

---

## Step-by-Step Setup

### 1. Install dependencies

```bash
cd rewear-app
npm install
cp .env.example .env
# Edit .env with your Supabase URL and Publishable Key (sb_publishable_...)
```

### 2. Create database schema (or run migration if already set up)

- **Fresh project:** Paste [`supabase/schema.sql`](./supabase/schema.sql) into **Supabase Dashboard → SQL Editor** and click **Run**.
- **Existing project (already ran earlier `schema.sql`):** Paste [`supabase/migrations/20261224_demo_payment.sql`](./supabase/migrations/20261224_demo_payment.sql) into SQL Editor and click **Run**.

### 3. Create the 6 demo Auth users

```bash
# macOS / Linux
SUPABASE_URL=https://YOUR_REF.supabase.co \
SUPABASE_SECRET_KEY=sb_secret_YOUR_SECRET_KEY \
node scripts/seed-demo-users.mjs

# Windows PowerShell
$env:SUPABASE_URL="https://YOUR_REF.supabase.co"
$env:SUPABASE_SECRET_KEY="sb_secret_YOUR_SECRET_KEY"
node scripts/seed-demo-users.mjs
```

Demo accounts created (default password: `ReWearDemo2026!`):
- **Buyer (Demo button):** `ananya@rewear.demo` — Ananya Sharma
- **Seller (Demo button, manual chat replies):** `riya@rewear.demo` — Riya Mehta (4.8★, 23 sold)
- **Auto-reply demo sellers:** `meera@rewear.demo`, `kabir@rewear.demo`, `tara@rewear.demo`, `aarav@rewear.demo`

### 4. Seed the 24 unique products, profiles, addresses, chats, offers & demo order

Paste [`supabase/seed.sql`](./supabase/seed.sql) into **Supabase Dashboard → SQL Editor** and click **Run**.

*(Optional)* Upload bundled seed images to Supabase Storage (`product-images/seed/`) and switch DB rows to live HTTPS URLs:

```bash
$env:SUPABASE_URL="https://YOUR_REF.supabase.co"
$env:SUPABASE_SECRET_KEY="sb_secret_YOUR_SECRET_KEY"
node scripts/upload-seed-images.mjs
# Run the printed UPDATE SQL snippet in Supabase SQL Editor.
```

### 5. Deploy the 2 Supabase Edge Functions

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy process-demo-payment
npx supabase functions deploy demo-seller-reply
```

### 6. Run locally or build an Android Preview APK (EAS)

Run locally (Expo Go):
```bash
npx expo start
```

Build an installable **Android APK** using [`eas.json`](./eas.json) (`preview` profile + `preview` EAS environment):

```bash
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR_REF.supabase.co" --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "sb_publishable_..." --visibility plaintext

eas build --platform android --profile preview
```

---

## Project Structure

```text
rewear-app/
├── App.tsx                                 # Font/theme/auth splash gate + providers
├── app.json                                # Expo config (userInterfaceStyle: automatic)
├── eas.json                                # EAS build config (preview Android APK profile)
├── .env.example                            # Public env template
├── assets/seed/                            # 24 unique product photos + close-ups + avatars
├── scripts/
│   ├── seed-demo-users.mjs                 # Creates deterministic demo Auth users (SUPABASE_SECRET_KEY)
│   └── upload-seed-images.mjs              # Optional Storage uploader (SUPABASE_SECRET_KEY)
├── supabase/
│   ├── config.toml                         # verify_jwt = false for functions doing manual JWT auth
│   ├── schema.sql                          # Tables, triggers, RPCs, RLS, Grants, Storage, Realtime
│   ├── migrations/
│   │   └── 20261224_demo_payment.sql       # Migration for built-in demo payment `payment_id`
│   ├── seed.sql                            # 6 profiles, 24 products, chats, offers, demo order
│   └── functions/
│       ├── _shared/supabase.ts             # Reads SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS + auth helper
│       ├── process-demo-payment/index.ts   # Server-side pricing, demo payment ID, atomic sold lock, order creation
│       └── demo-seller-reply/index.ts      # Auto-reply for demo sellers (skips Riya!)
└── src/
    ├── components/                         # Button, ConditionTag, DemoQrCode, ProductCard, SellerCard, OfferCard, EmptyState
    ├── constants/                          # theme.ts (light/dark/pastel tokens), catalog.ts
    ├── context/                            # ThemeContext, AuthContext, WishlistContext
    ├── lib/                                # supabase.ts, imageMap.ts, format.ts
    ├── navigation/RootNavigator.tsx        # Bottom tabs + root native stack (<200ms transitions)
    ├── screens/                            # All 14 screens (incl. Checkout & DemoPayment)
    └── types.ts
```

---

## Security Notes

- RLS is enabled on all 9 tables with explicit least-privilege `GRANT` statements (`anon` read-only on `profiles` and `products`; `service_role` full access).
- `profiles` does not expose emails publicly.
- Offer transitions are enforced by a PostgreSQL `BEFORE UPDATE` trigger: buyers can only transition `pending -> withdrawn`; sellers can only transition `pending -> accepted/rejected`.
- Order stages advance sequentially via `seller_advance_order_stage` RPC; escrow release only happens via `buyer_confirm_delivery` RPC.
- `SUPABASE_SECRET_KEY` and `SUPABASE_SECRET_KEYS` stay strictly server-side / local CLI only.
- ReWear never asks for, transmits, or stores real card numbers, CVVs, PINs, OTPs, bank logins, or UPI details.
- Escrow and payments are clearly labeled as **Demo** throughout the app.
