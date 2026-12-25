import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface WishlistContextValue {
  savedIds: Set<string>;
  isSaved: (productId: string) => boolean;
  toggleSave: (productId: string) => Promise<{ requiresAuth?: boolean; error?: string }>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const refreshWishlist = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setSavedIds(new Set());
      return;
    }
    const { data, error } = await supabase
      .from('wishlists')
      .select('product_id')
      .eq('user_id', user.id);

    if (!error && data) {
      setSavedIds(new Set(data.map((row) => row.product_id as string)));
    }
  }, [user]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const isSaved = useCallback((productId: string) => savedIds.has(productId), [savedIds]);

  const toggleSave = useCallback(
    async (productId: string) => {
      if (!user) return { requiresAuth: true };
      if (!isSupabaseConfigured) return { error: 'Supabase not configured' };

      const currentlySaved = savedIds.has(productId);
      // Optimistic toggle
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(productId);
        else next.add(productId);
        return next;
      });

      const { error } = currentlySaved
        ? await supabase.from('wishlists').delete().eq('user_id', user.id).eq('product_id', productId)
        : await supabase.from('wishlists').insert({ user_id: user.id, product_id: productId });

      if (error) {
        // Revert optimistic update
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (currentlySaved) next.add(productId);
          else next.delete(productId);
          return next;
        });
        return { error: error.message };
      }
      return {};
    },
    [user, savedIds],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({ savedIds, isSaved, toggleSave, refreshWishlist }),
    [savedIds, isSaved, toggleSave, refreshWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
