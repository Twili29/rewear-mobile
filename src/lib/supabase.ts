import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

export const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_PUBLISHABLE_KEY) &&
  !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
  !SUPABASE_PUBLISHABLE_KEY.includes('YOUR_SUPABASE_PUBLISHABLE_KEY');

export const DEMO_ACCOUNTS = {
  buyer: {
    email: process.env.EXPO_PUBLIC_DEMO_BUYER_EMAIL || 'ananya@rewear.demo',
    password: process.env.EXPO_PUBLIC_DEMO_BUYER_PASSWORD || 'ReWearDemo2026!',
    name: 'Ananya',
  },
  seller: {
    email: process.env.EXPO_PUBLIC_DEMO_SELLER_EMAIL || 'riya@rewear.demo',
    password: process.env.EXPO_PUBLIC_DEMO_SELLER_PASSWORD || 'ReWearDemo2026!',
    name: 'Riya',
  },
};

export const supabase = createClient(
  isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? SUPABASE_PUBLISHABLE_KEY : 'sb_publishable_placeholder',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
