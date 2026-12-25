// Optional helper: uploads all local assets/seed/*.jpg files to Supabase Storage
// bucket `product-images/seed/<file>` and prints SQL to replace `seed://<file>` references
// in `public.products`, `public.profiles`, and flaws JSON with live public HTTPS URLs.
//
// Usage (run locally with your Supabase Secret Key `sb_secret_...` — NEVER commit keys):
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SECRET_KEY=sb_secret_... node scripts/upload-seed-images.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.resolve(__dirname, '../assets/seed');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SECRET_KEY) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_SECRET_KEY environment variables.');
  process.exit(1);
}

const files = fs.readdirSync(SEED_DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
console.log(`Uploading ${files.length} seed images to product-images/seed/...`);

// New Supabase `sb_secret_...` keys are opaque API keys (not JWTs), so pass them ONLY
// in the `apikey` header — NOT in `Authorization: Bearer`.
for (const file of files) {
  const bytes = fs.readFileSync(path.join(SEED_DIR, file));
  const contentType = file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/product-images/seed/${file}`, {
    method: 'POST',
    headers: {
      apikey: SECRET_KEY,
      'Content-Type': contentType,
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!res.ok) {
    console.error(`Failed ${file}: ${res.status} ${await res.text()}`);
  } else {
    console.log(`Uploaded seed/${file}`);
  }
}

const publicPrefix = `${SUPABASE_URL}/storage/v1/object/public/product-images/seed/`;
console.log('\nUpload complete!');
console.log('To switch database rows from seed:// to live Storage URLs, run this SQL in Supabase SQL Editor:');
console.log(`
UPDATE public.profiles
SET avatar_url = replace(avatar_url, 'seed://', '${publicPrefix}')
WHERE avatar_url LIKE 'seed://%';

UPDATE public.products
SET
  images = ARRAY(SELECT replace(img, 'seed://', '${publicPrefix}') FROM unnest(images) AS img),
  flaws = replace(flaws::text, 'seed://', '${publicPrefix}')::jsonb
WHERE array_to_string(images, ',') LIKE '%seed://%';
`);
