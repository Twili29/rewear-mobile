import type { ImageSource } from 'expo-image';

// Static asset map for bundled seed photos referenced as `seed://<filename>` in SQL.
// Once `node scripts/upload-seed-images.mjs` is run, rows hold live HTTPS Supabase Storage URLs
// and resolve directly through `{ uri: ... }`. New user listings always use HTTPS Storage URLs.
const SEED_ASSETS: Record<string, ImageSource | number> = {
  'levis-front.jpg': require('../../assets/seed/levis-front.jpg'),
  'levis-back.jpg': require('../../assets/seed/levis-back.jpg'),
  'levis-detail.jpg': require('../../assets/seed/levis-detail.jpg'),
  'jacket-bomber.jpg': require('../../assets/seed/jacket-bomber.jpg'),
  'jacket-leather.jpg': require('../../assets/seed/jacket-leather.jpg'),
  'jacket-puffer.jpg': require('../../assets/seed/jacket-puffer.jpg'),

  'sneakers.jpg': require('../../assets/seed/sneakers.jpg'),
  'sneaker-flaw.jpg': require('../../assets/seed/sneaker-flaw.jpg'),
  'shoes-chelsea.jpg': require('../../assets/seed/shoes-chelsea.jpg'),
  'shoes-running.jpg': require('../../assets/seed/shoes-running.jpg'),
  'shoes-loafers.jpg': require('../../assets/seed/shoes-loafers.jpg'),

  'tote-bag.jpg': require('../../assets/seed/tote-bag.jpg'),
  'bag-crossbody.jpg': require('../../assets/seed/bag-crossbody.jpg'),
  'bag-backpack.jpg': require('../../assets/seed/bag-backpack.jpg'),
  'bag-shoulder.jpg': require('../../assets/seed/bag-shoulder.jpg'),

  'dress.jpg': require('../../assets/seed/dress.jpg'),
  'dress-linen.jpg': require('../../assets/seed/dress-linen.jpg'),
  'dress-black.jpg': require('../../assets/seed/dress-black.jpg'),
  'dress-wrap.jpg': require('../../assets/seed/dress-wrap.jpg'),

  'hoodie.jpg': require('../../assets/seed/hoodie.jpg'),
  'top-cardigan.jpg': require('../../assets/seed/top-cardigan.jpg'),
  'top-shirt.jpg': require('../../assets/seed/top-shirt.jpg'),
  'top-sweater.jpg': require('../../assets/seed/top-sweater.jpg'),

  'sunglasses.jpg': require('../../assets/seed/sunglasses.jpg'),
  'shades-aviator.jpg': require('../../assets/seed/shades-aviator.jpg'),
  'shades-cateye.jpg': require('../../assets/seed/shades-cateye.jpg'),
  'shades-round.jpg': require('../../assets/seed/shades-round.jpg'),

  'persona-ananya.jpg': require('../../assets/seed/persona-ananya.jpg'),
  'persona-riya.jpg': require('../../assets/seed/persona-riya.jpg'),
};

export function resolveImageSource(uri: string | null | undefined): ImageSource | number {
  if (!uri) return SEED_ASSETS['levis-front.jpg'];
  if (uri.startsWith('seed://')) {
    const key = uri.replace('seed://', '');
    return SEED_ASSETS[key] ?? SEED_ASSETS['levis-front.jpg'];
  }
  return { uri };
}
