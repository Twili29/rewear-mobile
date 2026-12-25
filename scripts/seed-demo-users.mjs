// Creates the 6 deterministic demo Auth users in Supabase so `supabase/seed.sql`
// can link profiles, products, conversations, offers, and orders cleanly.
//
// Usage (run locally with your Supabase Secret Key `sb_secret_...` — NEVER commit keys):
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/seed-demo-users.mjs

const SUPABASE_URL = process.env.SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'ReWearDemo2026!';

if (!SUPABASE_URL || !SECRET_KEY) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_SECRET_KEY environment variables.');
  process.exit(1);
}

const USERS = [
  { id: '11111111-1111-4111-8111-111111111101', email: 'ananya@rewear.demo', full_name: 'Ananya Sharma', handle: 'ananyasharma', city: 'Bengaluru' },
  { id: '11111111-1111-4111-8111-111111111102', email: 'riya@rewear.demo', full_name: 'Riya Mehta', handle: 'riyacloset', city: 'Bengaluru' },
  { id: '11111111-1111-4111-8111-111111111103', email: 'meera@rewear.demo', full_name: 'Meera Iyer', handle: 'meeraedits', city: 'Pune' },
  { id: '11111111-1111-4111-8111-111111111104', email: 'kabir@rewear.demo', full_name: 'Kabir Nair', handle: 'kabirthrifts', city: 'Mumbai' },
  { id: '11111111-1111-4111-8111-111111111105', email: 'tara@rewear.demo', full_name: 'Tara Verma', handle: 'tarastyle', city: 'Delhi' },
  { id: '11111111-1111-4111-8111-111111111106', email: 'aarav@rewear.demo', full_name: 'Aarav Kapoor', handle: 'aaravarchive', city: 'Hyderabad' },
];

// New Supabase `sb_secret_...` keys are opaque API keys (not JWTs), so pass them ONLY
// in the `apikey` header — NOT in `Authorization: Bearer`.
async function createDemoUser(user) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: SECRET_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: user.id,
      email: user.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: user.full_name,
        handle: user.handle,
        city: user.city,
      },
    }),
  });

  if (res.ok) {
    console.log(`Created ${user.email} (${user.id})`);
    return;
  }

  const text = await res.text();
  if (res.status === 422 || text.toLowerCase().includes('already')) {
    console.log(`Already exists: ${user.email}`);
    return;
  }
  console.error(`Failed for ${user.email}: HTTP ${res.status} — ${text}`);
}

for (const u of USERS) {
  await createDemoUser(u);
}
console.log('Done! Now run supabase/seed.sql in the Supabase SQL Editor.');
